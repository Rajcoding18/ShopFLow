import mongoose from "mongoose";
import ProductCategory from "./category.model.js";

function handleDuplicateCategory(error, res) {
  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "A category with this name already exists in this shop",
    });
  }

  return null;
}

export async function createCategory(req, res, next) {
  try {
    const { name, description = "" } = req.validatedBody;

    const category = await ProductCategory.create({
      shopId: req.shopId,
      name,
      nameKey: name.toLowerCase(),
      description,
      createdBy: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: "Category created successfully",
      category,
    });
  } catch (error) {
    if (handleDuplicateCategory(error, res)) return;
    next(error);
  }
}

export async function getCategories(req, res, next) {
  try {
    const categories = await ProductCategory.find({
      shopId: req.shopId,
      isActive: true,
    }).sort({ name: 1 });

    return res.json({
      success: true,
      count: categories.length,
      categories,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateCategory(req, res, next) {
  try {
    const { categoryId } = req.params;

    if (!mongoose.isValidObjectId(categoryId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid category ID",
      });
    }

    const updates = { ...req.validatedBody };

    if (updates.name !== undefined) {
      updates.nameKey = updates.name.toLowerCase();
    }

    const category = await ProductCategory.findOneAndUpdate(
      {
        _id: categoryId,
        shopId: req.shopId,
        isActive: true,
      },
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    return res.json({
      success: true,
      message: "Category updated successfully",
      category,
    });
  } catch (error) {
    if (handleDuplicateCategory(error, res)) return;
    next(error);
  }
}

export async function archiveCategory(req, res, next) {
  try {
    const { categoryId } = req.params;

    if (!mongoose.isValidObjectId(categoryId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid category ID",
      });
    }

    const category = await ProductCategory.findOneAndUpdate(
      {
        _id: categoryId,
        shopId: req.shopId,
        isActive: true,
      },
      { $set: { isActive: false } },
      { new: true }
    );

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Active category not found",
      });
    }

    return res.json({
      success: true,
      message: "Category archived successfully",
    });
  } catch (error) {
    next(error);
  }
}