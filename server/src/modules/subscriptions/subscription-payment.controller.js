
import mongoose from "mongoose";

import {
  createSubscriptionPaymentSchema,
  updateSubscriptionPaymentStatusSchema,
} from "./subscription-payment.validation.js";

import {
  recordSubscriptionPayment,
  listSubscriptionPayments,
  updateSubscriptionPaymentStatus,
} from "./subscription-payment.service.js";

export async function createPayment(req, res, next) {
  try {
    const parsed = createSubscriptionPaymentSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        message: "Invalid subscription payment details.",
        errors: parsed.error.issues,
      });
    }

    const payment = await recordSubscriptionPayment({
      data: parsed.data,
      userId: req.user._id,
    });

    return res.status(201).json({
      message: "Subscription payment recorded as pending.",
      payment,
    });
  } catch (error) {
    next(error);
  }
}

export async function getPayments(req, res, next) {
  try {
    const { shopId } = req.query;

    if (shopId && !mongoose.isValidObjectId(shopId)) {
      return res.status(400).json({
        message: "Invalid shop ID.",
      });
    }

    const payments = await listSubscriptionPayments(shopId);

    return res.status(200).json({
      count: payments.length,
      payments,
    });
  } catch (error) {
    next(error);
  }
}

export async function changePaymentStatus(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.paymentId)) {
      return res.status(400).json({
        message: "Invalid payment ID.",
      });
    }

    const parsed = updateSubscriptionPaymentStatusSchema.safeParse(
      req.body
    );

    if (!parsed.success) {
      return res.status(400).json({
        message: "Invalid payment status details.",
        errors: parsed.error.issues,
      });
    }

    const payment = await updateSubscriptionPaymentStatus({
      paymentId: req.params.paymentId,
      status: parsed.data.status,
      notes: parsed.data.notes,
    });

    return res.status(200).json({
      message: "Subscription payment status updated.",
      payment,
    });
  } catch (error) {
    next(error);
  }
}
