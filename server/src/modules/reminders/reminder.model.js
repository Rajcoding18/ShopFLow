
import mongoose from "mongoose";

const reminderSchema = new mongoose.Schema(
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
    },

    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
    },

    reminderType: {
      type: String,
      enum: ["before_due", "overdue"],
      required: true,
    },

    dueDateSnapshot: {
      type: Date,
      required: true,
    },

    scheduledAt: {
      type: Date,
      required: true,
      index: true,
    },

    dedupeKey: {
      type: String,
      required: true,
    },

    status: {
      type: String,
      enum: ["queued", "processing", "sent", "cancelled", "failed"],
      default: "queued",
      index: true,
    },

    attemptCount: { type: Number, default: 0 },
    lastError: { type: String, default: "" },
    sentAt: { type: Date, default: null },

    lockedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

reminderSchema.index(
  { shopId: 1, dedupeKey: 1 },
  { unique: true }
);

reminderSchema.index({
  status: 1,
  scheduledAt: 1,
});

const Reminder = mongoose.model("Reminder", reminderSchema);

export default Reminder;
