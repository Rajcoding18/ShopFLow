import mongoose from "mongoose";
import Customer from "./customer.model.js";
import { assertWithinPlanLimit } from "../subscriptions/entitlement.service.js";

const counterSchema = new mongoose.Schema({
  shopId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Shop",
    required: true,
  },
  name: {
    type: String,
    required: true,
  },
  sequence: {
    type: Number,
    default: 0,
  },
});

counterSchema.index(
  { shopId: 1, name: 1 },
  { unique: true }
);

const Counter =
  mongoose.models.CustomerCounter ||
  mongoose.model("CustomerCounter", counterSchema);

async function nextCustomerCode(shopId, session) {
  const counter = await Counter.findOneAndUpdate(
    { shopId, name: "customer" },
    { $inc: { sequence: 1 } },
    {
      new: true,
      upsert: true,
      setDefaultsOnInsert: true,
      session,
    }
  );

  return `CUS-${String(counter.sequence).padStart(6, "0")}`;
}

export async function createCustomer(data, shopId, userId) {
  const session = await mongoose.startSession();
  let customer;

  try {
    await session.withTransaction(async () => {
      const customerCode = await nextCustomerCode(shopId, session);
      await assertWithinPlanLimit(shopId, "customers");

      [customer] = await Customer.create(
        [{
          shopId,
          customerCode,
          name: data.name,
          phone: data.phone,
          address: data.address ?? "",
          notes: data.notes ?? "",
          whatsappConsent: data.whatsappConsent ?? false,
          createdBy: userId,
        }],
        { session }
      );
    });

    return customer;
  } finally {
    await session.endSession();
  }
}