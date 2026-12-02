import mongoose from "mongoose";
import Sale from "../sales/sale.model.js";
import Product from "../products/product.model.js";
import InventoryMovement from "../products/inventory-movement.model.js";
import SalesReturn from "./sales-return.model.js";
import { writeAuditLog } from "../audit/audit.service.js";

export async function createSalesReturn({
  shopId,
  saleId,
  items,
  reason,
  userId,
  ipAddress = "",
}) {
  const session = await mongoose.startSession();

  try {
    let createdReturn;

    await session.withTransaction(async () => {
      const sale = await Sale.findOne({
        _id: saleId,
        shopId,
      }).session(session);

      if (!sale) {
        const error = new Error("Sale not found");
        error.statusCode = 404;
        throw error;
      }

      if (sale.status !== "completed") {
        const error = new Error("Only completed sales can be returned");
        error.statusCode = 400;
        throw error;
      }

      const previousReturns = await SalesReturn.find({
        shopId,
        saleId,
        status: "completed",
      }).session(session);

      const alreadyReturned = new Map();

      for (const previousReturn of previousReturns) {
        for (const item of previousReturn.items) {
          const id = String(item.productId);
          alreadyReturned.set(
            id,
            (alreadyReturned.get(id) || 0) + item.quantity
          );
        }
      }

      const saleItems = new Map();

      for (const item of sale.items) {
        const id = String(item.productId);
        const existing = saleItems.get(id);

        if (existing) {
          existing.quantity += item.quantity;
          existing.lineTotal += item.lineTotal;
        } else {
          saleItems.set(id, {
            productId: item.productId,
            name: item.name,
            quantity: item.quantity,
            lineTotal: item.lineTotal,
          });
        }
      }

      const seen = new Set();
      const returnedItems = [];
      let returnValue = 0;

      for (const requested of items) {
        const id = String(requested.productId);

        if (seen.has(id)) {
          const error = new Error("Each product can appear only once per return");
          error.statusCode = 400;
          throw error;
        }

        seen.add(id);

        const original = saleItems.get(id);

        if (!original) {
          const error = new Error("Product does not belong to this sale");
          error.statusCode = 400;
          throw error;
        }

        const already = alreadyReturned.get(id) || 0;
        const remaining = original.quantity - already;

        if (requested.quantity > remaining) {
          const error = new Error(
            `Return quantity exceeds the remaining quantity for ${original.name}`
          );
          error.statusCode = 400;
          throw error;
        }

        const unitPrice = original.lineTotal / original.quantity;
        const itemReturnValue = Number(
          (unitPrice * requested.quantity).toFixed(2)
        );

        const product = await Product.findOne({
          _id: original.productId,
          shopId,
        }).session(session);

        if (!product) {
          const error = new Error(
            `Product record not found for ${original.name}`
          );
          error.statusCode = 409;
          throw error;
        }

        if (requested.restock) {
          const previousQuantity = product.stockQuantity;
          const newQuantity = previousQuantity + requested.quantity;

          product.stockQuantity = newQuantity;
          await product.save({ session });

          await InventoryMovement.create(
            [
              {
                shopId,
                productId: product._id,
                type: "return",
                quantity: requested.quantity,
                previousQuantity,
                newQuantity,
                referenceId: sale._id,
                note: "Customer sales return",
                createdBy: userId,
              },
            ],
            { session }
          );
        }

        returnedItems.push({
          productId: original.productId,
          name: original.name,
          quantity: requested.quantity,
          unitPrice,
          returnValue: itemReturnValue,
          restocked: requested.restock,
        });

        returnValue += itemReturnValue;
      }

      returnValue = Number(returnValue.toFixed(2));

      // Return number uses a unique ID-based value to avoid counter races.
      const returnNumber = `RET-${new mongoose.Types.ObjectId().toString().toUpperCase()}`;

      const [result] = await SalesReturn.create(
        [
          {
            shopId,
            saleId,
            returnNumber,
            items: returnedItems,
            returnValue,
            reason,
            createdBy: userId,
          },
        ],
        { session }
      );

      await writeAuditLog({
        shopId,
        actorId: userId,
        action: "sales.return.created",
        entityType: "SalesReturn",
        entityId: result._id,
        details: {
          saleId: String(saleId),
          returnNumber,
          returnValue,
          itemCount: returnedItems.length,
        },
        ipAddress,
        session,
      });

      createdReturn = result;
    });

    return createdReturn;
  } finally {
    await session.endSession();
  }
}

export async function listSalesReturns(shopId, saleId) {
  return SalesReturn.find({ shopId, saleId })
    .sort({ createdAt: -1 })
    .lean();
}