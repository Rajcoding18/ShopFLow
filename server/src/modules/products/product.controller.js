import mongoose from "mongoose";
import Product from "./product.model.js";
import ProductCategory from "../categories/category.model.js";
import InventoryMovement from "../inventory/inventoryMovement.model.js";
import { createProduct, adjustStock } from "./product.service.js";

function handleDuplicate(error, res) {
  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "This SKU or barcode already exists in this shop",
    });
  }
  return null;
}

export async function addProduct(req, res, next) {
  try {
    const product = await createProduct(
      req.validatedBody,
      req.shopId,
      req.user._id
    );

    return res.status(201).json({
      success: true,
      message: "Product created successfully",
      product,
    });
  } catch (error) {
    if (handleDuplicate(error, res)) return;
    next(error);
  }
}

export async function listProducts(req, res, next) {
  try {
    const filter = {
      shopId: req.shopId,
      isActive: true,
    };

    if (req.query.categoryId) {
      if (!mongoose.isValidObjectId(req.query.categoryId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid category ID",
        });
      }

      filter.categoryId = req.query.categoryId;
    }

    if (req.query.search) {
      const search = String(req.query.search).trim().slice(0, 100);

      if (search) {
        const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const regex = new RegExp(escaped, "i");

        filter.$or = [
          { name: regex },
          { sku: regex },
          { barcode: regex },
        ];
      }
    }

    const products = await Product.find(filter)
      .populate("categoryId", "name")
      .sort({ name: 1 })
      .limit(100);

    return res.json({
      success: true,
      count: products.length,
      products,
    });
  } catch (error) {
    next(error);
  }
}

export async function editProduct(req, res, next) {
  try {
    const { productId } = req.params;

    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    const updates = { ...req.validatedBody };

    if (updates.categoryId) {
      const category = await ProductCategory.findOne({
        _id: updates.categoryId,
        shopId: req.shopId,
        isActive: true,
      });

      if (!category) {
        return res.status(400).json({
          success: false,
          message: "Active category not found in this shop",
        });
      }
    }

    if (updates.sku !== undefined) {
      updates.sku = updates.sku.trim().toUpperCase() || undefined;
    }

    if (updates.barcode !== undefined) {
      updates.barcode = updates.barcode.trim() || undefined;
    }

    const product = await Product.findOneAndUpdate(
      {
        _id: productId,
        shopId: req.shopId,
        isActive: true,
      },
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    return res.json({
      success: true,
      message: "Product updated successfully",
      product,
    });
  } catch (error) {
    if (handleDuplicate(error, res)) return;
    next(error);
  }
}

export async function changeStock(req, res, next) {
  try {
    const { productId } = req.params;

    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    const movement = await adjustStock({
      shopId: req.shopId,
      productId,
      userId: req.user._id,
      ...req.validatedBody,
    });

    return res.status(201).json({
      success: true,
      message: "Stock updated successfully",
      movement,
    });
  } catch (error) {
    next(error);
  }
}

export async function getStockHistory(req, res, next) {
  try {
    const { productId } = req.params;

    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    const product = await Product.exists({
      _id: productId,
      shopId: req.shopId,
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const movements = await InventoryMovement.find({
      shopId: req.shopId,
      productId,
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .populate("createdBy", "name");

    return res.json({
      success: true,
      count: movements.length,
      movements,
    });
  } catch (error) {
    next(error);
  }
}

export async function archiveProduct(req, res, next) {
  try {
    const { productId } = req.params;

    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    const product = await Product.findOneAndUpdate(
      {
        _id: productId,
        shopId: req.shopId,
        isActive: true,
      },
      { $set: { isActive: false } },
      { new: true }
    );

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Active product not found",
      });
    }

    return res.json({
      success: true,
      message: "Product archived successfully",
    });
  } catch (error) {
    next(error);
  }
}

export async function getLowStockProducts(req, res, next) {
  try {
    const products = await Product.find({
      shopId: req.shopId,
      isActive: true,
      $expr: {
        $lte: ["$stockQuantity", "$lowStockThreshold"],
      },
    })
      .populate("categoryId", "name")
      .sort({ stockQuantity: 1 })
      .limit(200);

    return res.json({
      success: true,
      count: products.length,
      products,
    });
  } catch (error) {
    next(error);
  }
}

export async function getShopStockMovements(req, res, next) {
  try {
    const filter = { shopId: req.shopId };

    if (req.query.productId) {
      if (!mongoose.isValidObjectId(req.query.productId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid product ID",
        });
      }

      filter.productId = req.query.productId;
    }

    const movements = await InventoryMovement.find(filter)
      .populate("productId", "name sku unit")
      .populate("createdBy", "name")
      .sort({ createdAt: -1 })
      .limit(200);

    return res.json({
      success: true,
      count: movements.length,
      movements,
    });
  } catch (error) {
    next(error);
  }
}