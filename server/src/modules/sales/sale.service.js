
import mongoose from "mongoose";
import Sale from "./sale.model.js";
import Payment from "./payment.model.js";
import Product from "../products/product.model.js";
import Customer from "../customers/customer.model.js";
import InventoryMovement from "../products/inventory-movement.model.js";


// Generates numbers such as SALE-000001 separately for each shop.
const saleCounterSchema = new mongoose.Schema(
  {
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    name: { type: String, required: true },
    sequence: { type: Number, default: 0 },
  },
  { timestamps: true }
);

saleCounterSchema.index(
  { shopId: 1, name: 1 },
  { unique: true }
);

const SaleCounter =
  mongoose.models.SaleCounter ||
  mongoose.model("SaleCounter", saleCounterSchema);

const money = (value) =>
  Math.round((value + Number.EPSILON) * 100) / 100;

async function nextSaleNumber(shopId, session) {
  const counter = await SaleCounter.findOneAndUpdate(
    { shopId, name: "sale" },
    { $inc: { sequence: 1 } },
    { new: true, upsert: true, session }
  );

  return `SALE-${String(counter.sequence).padStart(6, "0")}`;
}

export async function createSale({
  shopId,
  userId,
  idempotencyKey,
  data,
}) {
  if (!idempotencyKey || idempotencyKey.length > 200) {
    const error = new Error(
      "A valid Idempotency-Key header is required."
    );
    error.statusCode = 400;
    throw error;
  }

  // Return the previous result when the same request is retried.
  const existing = await Sale.findOne({
    shopId,
    idempotencyKey,
  });

  if (existing) return existing;

  const session = await mongoose.startSession();
  let createdSale;

  try {
    await session.withTransaction(async () => {
      // Recheck inside the transaction.
      const duplicate = await Sale.findOne({
        shopId,
        idempotencyKey,
      }).session(session);

      if (duplicate) {
        createdSale = duplicate;
        return;
      }

      let customer = null;

      if (data.customerId) {
        customer = await Customer.findOne({
          _id: data.customerId,
          shopId,
          isActive: true,
        }).session(session);

        if (!customer) {
          const error = new Error(
            "Customer not found in this shop."
          );
          error.statusCode = 404;
          throw error;
        }
      }

      // Combine repeated product IDs so stock is deducted once
      // for the combined quantity.
      const quantities = new Map();

      for (const item of data.items) {
        const key = String(item.productId);
        quantities.set(
          key,
          (quantities.get(key) || 0) + item.quantity
        );
      }

      const items = [];
      let subtotal = 0;

      for (const [productId, quantity] of quantities) {
        const product = await Product.findOne({
          _id: productId,
          shopId,
          isActive: true,
        }).session(session);

        if (!product) {
          const error = new Error(
            `Product ${productId} was not found in this shop.`
          );
          error.statusCode = 404;
          throw error;
        }

        if (!Number.isFinite(quantity) || quantity <= 0) {
          const error = new Error("Invalid product quantity.");
          error.statusCode = 400;
          throw error;
        }

        const unitPrice = money(product.sellingPrice);
        const lineTotal = money(unitPrice * quantity);

        items.push({
          productId: product._id,
          name: product.name,
          sku: product.sku || "",
          unit: product.unit,
          quantity,
          unitPrice,
          costPrice: money(product.costPrice || 0),
          lineTotal,
        });

        subtotal = money(subtotal + lineTotal);
      }

      const discount = money(data.discount || 0);

      if (discount > subtotal) {
        const error = new Error(
          "Discount cannot exceed the subtotal."
        );
        error.statusCode = 400;
        throw error;
      }

      const total = money(subtotal - discount);
      const initialPayment = money(data.initialPayment || 0);

      if (initialPayment > total) {
        const error = new Error(
          "Initial payment cannot exceed the sale total."
        );
        error.statusCode = 400;
        throw error;
      }

      if (initialPayment > 0 && !customer && initialPayment < total) {
        const error = new Error(
          "A customer is required for a credit or partial-payment sale."
        );
        error.statusCode = 400;
        throw error;
      }

      if (initialPayment < total && !customer) {
        const error = new Error(
          "Select a customer when the sale has an outstanding balance."
        );
        error.statusCode = 400;
        throw error;
      }

      const saleNumber = await nextSaleNumber(shopId, session);

      const [sale] = await Sale.create(
        [{
          shopId,
          saleNumber,
          idempotencyKey,
          customerId: customer?._id || null,
          dueDate: data.dueDate ? new Date(data.dueDate) : null,
          dueDateUpdatedAt: data.dueDate ? new Date() : null,
          items,
          subtotal,
          discount,
          total,
          paymentStatus:
            initialPayment === 0
              ? "unpaid"
              : initialPayment >= total
                ? "paid"
                : "partial",
          createdBy: userId,
        }],
        { session }
      );

      // Deduct stock atomically. A concurrent sale cannot make
      // this product's stock negative.
      for (const item of items) {
        const product = await Product.findOneAndUpdate(
          {
            _id: item.productId,
            shopId,
            isActive: true,
            stockQuantity: { $gte: item.quantity },
          },
          {
            $inc: { stockQuantity: -item.quantity },
          },
          {
            new: true,
            session,
          }
        );

        if (!product) {
          const error = new Error(
            `Insufficient stock for ${item.name}.`
          );
          error.statusCode = 409;
          throw error;
        }

        const previousQuantity =
          money(product.stockQuantity + item.quantity);

        await InventoryMovement.create(
          [
            {
              shopId,
              productId: item.productId,
              type: "sale",
              quantityChange: -item.quantity,
              quantityBefore: previousQuantity,
              quantityAfter: product.stockQuantity,
              reason: `Sale ${saleNumber}`,
              createdBy: userId,
            },
          ],
          { session }
        );
      }

      // Record money received as a separate payment document.
      if (initialPayment > 0) {
        await Payment.create(
          [{
            shopId,
            saleId: sale._id,
            customerId: customer?._id || null,
            amount: initialPayment,
            method: data.paymentMethod,
            reference: data.paymentReference || "",
            idempotencyKey: `${idempotencyKey}:initial-payment`,
            receivedBy: userId,
          }],
          { session }
        );
      }

      createdSale = sale;
    });

    return createdSale;
  } catch (error) {
    // If two identical requests arrive together, the unique index
    // prevents duplicates. Return the already-created sale.
    if (error.code === 11000) {
      const duplicate = await Sale.findOne({
        shopId,
        idempotencyKey,
      });

      if (duplicate) return duplicate;
    }

    throw error;
  } finally {
    await session.endSession();
  }
}

export async function listSales(shopId, filters = {}) {
  const query = { shopId };

  if (filters.status) query.status = filters.status;

  if (filters.customerId) {
    query.customerId = filters.customerId;
  }

  return Sale.find(query)
    .populate("customerId", "customerCode name phone")
    .sort({ createdAt: -1 })
    .limit(100);
}

export async function getSaleById(shopId, saleId) {
  return Sale.findOne({ _id: saleId, shopId })
    .populate("customerId", "customerCode name phone");
}
