import mongoose from "mongoose";

const shopSettingsSchema = new mongoose.Schema(
  {
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
      unique: true,
      index: true,
    },

    businessName: {
      type: String,
      trim: true,
      maxlength: 150,
      default: "",
    },

    phone: {
      type: String,
      trim: true,
      default: "",
    },

    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: "",
    },

    address: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },

    gstNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: "",
    },

    currency: {
      type: String,
      enum: ["INR"],
      default: "INR",
    },

    timezone: {
      type: String,
      default: "Asia/Kolkata",
    },

    invoicePrefix: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 10,
      default: "INV",
    },

    defaultLowStockThreshold: {
      type: Number,
      min: 0,
      default: 5,
    },

    invoiceNotes: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "Thank you for your business!",
    },

    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

export default mongoose.model("ShopSettings", shopSettingsSchema);