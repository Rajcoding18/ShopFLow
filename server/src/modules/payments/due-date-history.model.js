
import mongoose from "mongoose";

const dueDateHistorySchema = new mongoose.Schema(
  {
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
      index: true,
    },
    saleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Sale",
      required: true,
      index: true,
    },
    previousDueDate: {
      type: Date,
      default: null,
    },
    newDueDate: {
      type: Date,
      required: true,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

dueDateHistorySchema.index({
  shopId: 1,
  saleId: 1,
  createdAt: -1,
});

const DueDateHistory = mongoose.model(
  "DueDateHistory",
  dueDateHistorySchema
);

export default DueDateHistory;
