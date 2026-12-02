
import mongoose from "mongoose";
import Shop from "../shops/shop.model.js";
import ShopSubscription from "./subscription.model.js";
import SubscriptionPayment from "./subscription-payment.model.js";

function httpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

// Record a new subscription payment as pending.
export async function recordSubscriptionPayment({
  data,
  userId,
}) {
  const shop = await Shop.findById(data.shopId);

  if (!shop) {
    throw httpError("Shop not found.", 404);
  }

  const subscription = await ShopSubscription.findOne({
    shopId: shop._id,
  });

  if (!subscription) {
    throw httpError(
      "This shop does not have an assigned subscription.",
      404
    );
  }

  const payment = await SubscriptionPayment.create({
    shopId: shop._id,
    subscriptionId: subscription._id,
    amount: Math.round((data.amount + Number.EPSILON) * 100) / 100,
    method: data.method,
    reference: data.reference || "",
    paidAt: data.paidAt ? new Date(data.paidAt) : null,
    notes: data.notes || "",
    recordedBy: userId,
    // New payments always require confirmation.
    status: "pending",
  });

  return payment;
}

// List payment history, optionally filtered by shop.
export async function listSubscriptionPayments(shopId) {
  const filter = {};

  if (shopId) {
    if (!mongoose.isValidObjectId(shopId)) {
      throw httpError("Invalid shop ID.", 400);
    }

    filter.shopId = shopId;
  }

  return SubscriptionPayment.find(filter)
    .populate("shopId", "name category phone")
    .populate({
      path: "subscriptionId",
      select: "status billingCycle planId",
      populate: {
        path: "planId",
        select: "name code monthlyPrice yearlyPrice",
      },
    })
    .populate("recordedBy", "name email")
    .sort({ createdAt: -1 })
    .lean();
}

// Confirm or update a recorded payment.
export async function updateSubscriptionPaymentStatus({
  paymentId,
  status,
  notes,
}) {
  if (!mongoose.isValidObjectId(paymentId)) {
    throw httpError("Invalid payment ID.", 400);
  }

  const payment = await SubscriptionPayment.findById(paymentId);

  if (!payment) {
    throw httpError("Subscription payment not found.", 404);
  }

  if (payment.status === "refunded") {
    throw httpError(
      "A refunded payment cannot be changed.",
      409
    );
  }

  if (payment.status === status) {
    return payment;
  }

  // A completed payment can only be changed to refunded.
  if (
    payment.status === "completed" &&
    status !== "refunded"
  ) {
    throw httpError(
      "A completed payment can only be marked as refunded.",
      409
    );
  }

  payment.status = status;

  if (status === "completed") {
    // Set the confirmation date if one has not been recorded.
    payment.paidAt = payment.paidAt || new Date();
  }

  if (notes !== undefined) {
    payment.notes = notes;
  }

  await payment.save();

  return payment;
}
