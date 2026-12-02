import mongoose from "mongoose";

const inventoryMovementSchema = new mongoose.Schema(
  {
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
      index: true,
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    type: {
  type: String,
  enum: [
    "opening",
    "receipt",
    "adjustment",
    "damage",
    "return",
    "sale",
  ],
  required: true,
},
    quantityChange: {
      type: Number,
      required: true,
      validate: {
        validator: (value) => Number.isFinite(value) && value !== 0,
        message: "Quantity change must be a non-zero number",
      },
    },
    quantityBefore: {
      type: Number,
      required: true,
      min: 0,
    },
    quantityAfter: {
      type: Number,
      required: true,
      min: 0,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 300,
      required: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

inventoryMovementSchema.index({ shopId: 1, productId: 1, createdAt: -1 });

export default mongoose.model(
  "InventoryMovement",
  inventoryMovementSchema
);