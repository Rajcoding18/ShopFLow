import mongoose from "mongoose";

import Purchase from "./purchase.model.js";
import Supplier from "../suppliers/supplier.model.js";
import Product from "../products/product.model.js";
import InventoryMovement from "../products/inventory-movement.model.js";

const counterSchema = new mongoose.Schema({
  shopId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
  },
  value: { type: Number, default: 0 },
});

counterSchema.index({ shopId: 1 }, { unique: true });

const PurchaseCounter =
  mongoose.models.PurchaseCounter ||
  mongoose.model("PurchaseCounter", counterSchema);

function httpError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export async function createPurchase(shopId, userId, data, idempotencyKey) {
  const session = await mongoose.startSession();

  try {
    let createdPurchase;

    await session.withTransaction(async () => {
      // A retry with the same key returns the original purchase.
      if (idempotencyKey) {
        const existing = await Purchase.findOne({
          shopId,
          idempotencyKey,
        }).session(session);

        if (existing) {
          createdPurchase = existing;
          return;
        }
      }

      const supplier = await Supplier.findOne({
        _id: data.supplierId,
        shopId,
        isActive: true,
      }).session(session);

      if (!supplier) {
        throw httpError("Active supplier not found in this shop", 404);
      }

      // Combine duplicate product lines into one line.
      const quantities = new Map();

      for (const item of data.items) {
        const key = String(item.productId);
        const existing = quantities.get(key);

        if (existing) {
          existing.quantity += item.quantity;

          if (item.costPrice !== undefined) {
            existing.costPrice = item.costPrice;
          }
        } else {
          quantities.set(key, {
            productId: item.productId,
            quantity: item.quantity,
            costPrice: item.costPrice,
          });
        }
      }

      const items = [];
      let subtotal = 0;

      for (const input of quantities.values()) {
        const product = await Product.findOne({
          _id: input.productId,
          shopId,
          isActive: true,
        }).session(session);

        if (!product) {
          throw httpError(
            `Product ${input.productId} was not found in this shop`,
            404
          );
        }

        const costPrice =
          input.costPrice !== undefined
            ? input.costPrice
            : product.costPrice;

        const lineTotal = roundMoney(input.quantity * costPrice);

        items.push({
          productId: product._id,
          name: product.name,
          sku: product.sku || "",
          quantity: input.quantity,
          unit: product.unit,
          costPrice,
          lineTotal,
        });

        subtotal = roundMoney(subtotal + lineTotal);
      }

      const discount = roundMoney(data.discount || 0);

      if (discount > subtotal) {
        throw httpError("Discount cannot exceed purchase subtotal");
      }

      const total = roundMoney(subtotal - discount);
      const amountPaid = roundMoney(data.amountPaid || 0);

      if (amountPaid > total) {
        throw httpError("Amount paid cannot exceed purchase total");
      }

      const paymentStatus =
        amountPaid === 0
          ? "unpaid"
          : amountPaid >= total
            ? "paid"
            : "partial";

      const counter = await PurchaseCounter.findOneAndUpdate(
        { shopId },
        { $inc: { value: 1 } },
        {
          new: true,
          upsert: true,
          setDefaultsOnInsert: true,
          session,
        }
      );

      const purchaseNumber =
        `PUR-${String(counter.value).padStart(6, "0")}`;

      const [purchase] = await Purchase.create(
        [
          {
            shopId,
            purchaseNumber,
            supplierId: supplier._id,
            items,
            subtotal,
            discount,
            total,
            amountPaid,
            paymentStatus,
            status: "received",
            notes: data.notes || "",
            createdBy: userId,
            idempotencyKey: idempotencyKey || undefined,
          },
        ],
        { session }
      );

      // Increase stock and record a movement for every product.
      for (const item of items) {
        const updatedProduct = await Product.findOneAndUpdate(
          {
            _id: item.productId,
            shopId,
            isActive: true,
          },
          {
            $inc: { stockQuantity: item.quantity },
            $set: { costPrice: item.costPrice },
          },
          { new: true, session }
        );

        if (!updatedProduct) {
          throw httpError("Product could not be updated", 409);
        }

        const quantityAfter = updatedProduct.stockQuantity;
        const quantityBefore = quantityAfter - item.quantity;

        await InventoryMovement.create(
          [
            {
              shopId,
              productId: item.productId,
              type: "receipt",
              quantity: item.quantity,
              previousQuantity: quantityBefore,
              newQuantity: quantityAfter,
              referenceId: purchase._id,
              note: `Purchase ${purchaseNumber} received`,
              createdBy: userId,
            },
          ],
          { session }
        );
      }

      createdPurchase = purchase;
    });

    return createdPurchase;
  } finally {
    await session.endSession();
  }
}

export async function listPurchases(shopId, filters = {}) {
  const query = { shopId };

  if (filters.supplierId) {
    if (!mongoose.isValidObjectId(filters.supplierId)) {
      throw httpError("Invalid supplier ID");
    }

    query.supplierId = filters.supplierId;
  }

  if (filters.status) {
    if (!["received", "cancelled"].includes(filters.status)) {
      throw httpError("Invalid purchase status");
    }

    query.status = filters.status;
  }

  return Purchase.find(query)
    .populate("supplierId", "name phone")
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
}

export async function getPurchaseById(shopId, purchaseId) {
  if (!mongoose.isValidObjectId(purchaseId)) {
    throw httpError("Invalid purchase ID");
  }

  const purchase = await Purchase.findOne({
    _id: purchaseId,
    shopId,
  })
    .populate("supplierId", "name phone email address")
    .lean();

  if (!purchase) throw httpError("Purchase not found", 404);

  return purchase;
}