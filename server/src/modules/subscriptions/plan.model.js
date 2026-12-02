import mongoose from "mongoose";

const planSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    description: {
      type: String,
      default: "",
      maxlength: 500,
    },
    monthlyPrice: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    yearlyPrice: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    limits: {
      products: { type: Number, default: 100, min: -1 },
      customers: { type: Number, default: 500, min: -1 },
      staff: { type: Number, default: 2, min: -1 },
    },
    features: {
      type: [String],
      default: ["products", "customers", "sales", "basic_reports"],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

planSchema.index({ isActive: 1, sortOrder: 1 });

export default mongoose.model("SubscriptionPlan", planSchema);