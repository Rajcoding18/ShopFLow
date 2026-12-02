import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
    },
    saleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Sale",
      default: null,
    },
    messageType: {
      type: String,
      enum: [
        "invoice",
        "payment_receipt",
        "payment_reminder",
        "overdue_reminder",
        "payment_confirmation",
      ],
      required: true,
    },
    recipient: { type: String, required: true },
    templateName: { type: String, required: true },
    languageCode: { type: String, required: true },
    status: {
      type: String,
      enum: ["queued", "sent", "delivered", "read", "failed"],
      default: "queued",
    },
    providerMessageId: { type: String, default: null },
    attemptCount: { type: Number, default: 0 },
    lastError: { type: String, default: "" },
    sentAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    readAt: { type: Date, default: null },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

messageSchema.index({ shopId: 1, createdAt: -1 });
messageSchema.index({ shopId: 1, customerId: 1, createdAt: -1 });
messageSchema.index(
  { providerMessageId: 1 },
  { unique: true, sparse: true }
);

const WhatsAppMessage = mongoose.model(
  "WhatsAppMessage",
  messageSchema
);

export default WhatsAppMessage;
