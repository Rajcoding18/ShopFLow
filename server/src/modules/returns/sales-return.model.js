import mongoose from "mongoose";

const returnedItemSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    name: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    returnValue: { type: Number, required: true, min: 0 },
    restocked: { type: Boolean, default: true },
  },
  { _id: false }
);

const salesReturnSchema = new mongoose.Schema(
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
    returnNumber: { type: String, required: true },
    items: {
      type: [returnedItemSchema],
      required: true,
    },
    returnValue: { type: Number, required: true, min: 0 },
    reason: { type: String, trim: true, maxlength: 500, default: "" },
    status: {
      type: String,
      enum: ["completed"],
      default: "completed",
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    refundedAmount: {
  type: Number,
  min: 0,
  default: 0,
},
  },
  { timestamps: true }
);

salesReturnSchema.index({ shopId: 1, returnNumber: 1 }, { unique: true });
salesReturnSchema.index({ shopId: 1, saleId: 1, createdAt: -1 });

export default mongoose.model("SalesReturn", salesReturnSchema);