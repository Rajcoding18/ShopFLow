import mongoose from "mongoose";

const refundSchema = new mongoose.Schema(
  {
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
    },
    saleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Sale",
      required: true,
    },
    returnId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SalesReturn",
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0.01,
    },
    method: {
      type: String,
      enum: ["cash", "upi", "bank_transfer", "card", "other"],
      required: true,
    },
    reference: {
      type: String,
      trim: true,
      maxlength: 150,
      default: "",
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    idempotencyKey: {
      type: String,
      required: true,
      maxlength: 150,
    },
    status: {
      type: String,
      enum: ["completed"],
      default: "completed",
    },
    refundedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

refundSchema.index(
  { shopId: 1, idempotencyKey: 1 },
  { unique: true }
);

refundSchema.index({ shopId: 1, saleId: 1, createdAt: -1 });

export default mongoose.model("Refund", refundSchema);