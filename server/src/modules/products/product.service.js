import mongoose from "mongoose";
import Product from "./product.model.js";
import ProductCategory from "../categories/category.model.js";
import InventoryMovement from "../inventory/inventoryMovement.model.js";
import { assertWithinPlanLimit } from "../subscriptions/entitlement.service.js";

export async function createProduct(data, shopId, userId) {
  await assertWithinPlanLimit(shopId, "products");

  const category = await ProductCategory.findOne({
    _id: data.categoryId,
    shopId,
    isActive: true,
  });

  if (!category) {
    const error = new Error("Active category not found in this shop");
    error.statusCode = 400;
    throw error;
  }

  const session = await mongoose.startSession();
  let product;

  try {
    await session.withTransaction(async () => {
      const [created] = await Product.create(
        [{
          shopId,
          categoryId: category._id,
          name: data.name,
          sku: data.sku?.trim().toUpperCase() || undefined,
          barcode: data.barcode?.trim() || undefined,
          unit: data.unit,
          costPrice: data.costPrice,
          sellingPrice: data.sellingPrice,
          lowStockThreshold: data.lowStockThreshold ?? 5,
          stockQuantity: data.openingStock,
          createdBy: userId,
        }],
        { session }
      );

      product = created;

      if (data.openingStock > 0) {
        await InventoryMovement.create(
          [{
            shopId,
            productId: created._id,
            type: "opening",
            quantityChange: data.openingStock,
            quantityBefore: 0,
            quantityAfter: data.openingStock,
            reason: "Opening stock when product was created",
            createdBy: userId,
          }],
          { session }
        );
      }
    });

    return product;
  } finally {
    await session.endSession();
  }
}

export async function adjustStock({
  shopId,
  productId,
  userId,
  quantityChange,
  type,
  reason,
}) {
  const session = await mongoose.startSession();
  let movement;

  try {
    await session.withTransaction(async () => {
      const filter = {
        _id: productId,
        shopId,
        isActive: true,
      };

      if (quantityChange < 0) {
        filter.stockQuantity = { $gte: -quantityChange };
      }

      const product = await Product.findOneAndUpdate(
        filter,
        { $inc: { stockQuantity: quantityChange } },
        { new: false, session }
      );

      if (!product) {
        const error = new Error(
          "Product not found or insufficient stock"
        );
        error.statusCode = 400;
        throw error;
      }

      const quantityBefore = product.stockQuantity;
      const quantityAfter = quantityBefore + quantityChange;

      [movement] = await InventoryMovement.create(
        [{
          shopId,
          productId,
          type,
          quantityChange,
          quantityBefore,
          quantityAfter,
          reason,
          createdBy: userId,
        }],
        { session }
      );
    });

    return movement;
  } finally {
    await session.endSession();
  }
}