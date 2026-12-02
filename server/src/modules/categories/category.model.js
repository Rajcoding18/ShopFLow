import mongoose from "mongoose";

const categorySchema = new mongoose.Schema(
  {
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    nameKey: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 300,
      default: "",
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

// Category names must be unique within a shop, ignoring letter case.
categorySchema.index(
  { shopId: 1, nameKey: 1 },
  { unique: true }
);

categorySchema.index({ shopId: 1, isActive: 1, name: 1 });

export default mongoose.model("ProductCategory", categorySchema);