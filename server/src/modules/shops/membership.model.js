import mongoose from "mongoose";

const membershipSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
    },
    role: {
      type: String,
      enum: ["owner", "manager", "cashier", "inventory", "accountant"],
      required: true,
    },
    status: {
      type: String,
      enum: ["active", "suspended"],
      default: "active",
    },
  },
  { timestamps: true }
);

membershipSchema.index({ userId: 1, shopId: 1 }, { unique: true });
membershipSchema.index({ shopId: 1, role: 1 });

export default mongoose.model("ShopMembership", membershipSchema);