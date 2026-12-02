import mongoose from "mongoose";

const shopSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    category: {
      type: String,
      enum: ["small", "medium", "wholesale", "enterprise"],
      default: "small",
      required: true,
    },
    phone: {
      type: String,
      trim: true,
      default: "",
      maxlength: 20,
    },
    address: {
      type: String,
      trim: true,
      default: "",
      maxlength: 300,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

export default mongoose.model("Shop", shopSchema);