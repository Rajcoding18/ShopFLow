
import mongoose from "mongoose";
import {
  recordPaymentSchema,
  updateDueDateSchema,
} from "./payment.validation.js";

import {
  recordPayment,
  getSalePaymentSummary,
  getCustomerDues,
  listCustomerDues,
  changeSaleDueDate,
  getDueDateHistory,
} from "./payment.service.js";

function validId(value) {
  return mongoose.isValidObjectId(value);
}

export async function addPayment(req, res, next) {
  try {
    if (!validId(req.params.saleId)) {
      return res.status(400).json({ message: "Invalid sale ID." });
    }

    const parsed = recordPaymentSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        message: "Invalid payment details.",
        errors: parsed.error.issues,
      });
    }

    const result = await recordPayment({
      shopId: req.params.shopId,
      saleId: req.params.saleId,
      userId: req.user._id,
      idempotencyKey: req.get("Idempotency-Key"),
      data: parsed.data,
    });

    res.status(result.duplicate ? 200 : 201).json({
      message: result.duplicate
        ? "Payment request already processed."
        : "Payment recorded successfully.",
      payment: result.payment,
    });
  } catch (error) {
    next(error);
  }
}

export async function getSalePayments(req, res, next) {
  try {
    if (!validId(req.params.saleId)) {
      return res.status(400).json({ message: "Invalid sale ID." });
    }

    const summary = await getSalePaymentSummary(
      req.params.shopId,
      req.params.saleId
    );

    res.json(summary);
  } catch (error) {
    next(error);
  }
}

export async function getDues(req, res, next) {
  try {
    const dues = await listCustomerDues(req.params.shopId);
    res.json({ dues });
  } catch (error) {
    next(error);
  }
}

export async function getDuesForCustomer(req, res, next) {
  try {
    if (!validId(req.params.customerId)) {
      return res.status(400).json({
        message: "Invalid customer ID.",
      });
    }

    const summary = await getCustomerDues(
      req.params.shopId,
      req.params.customerId
    );

    res.json(summary);
  } catch (error) {
    next(error);
  }
}

export async function updateDueDate(req, res, next) {
  try {
    if (!validId(req.params.saleId)) {
      return res.status(400).json({ message: "Invalid sale ID." });
    }

    const parsed = updateDueDateSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        message: "Invalid due date details.",
        errors: parsed.error.issues,
      });
    }

    const sale = await changeSaleDueDate({
      shopId: req.params.shopId,
      saleId: req.params.saleId,
      userId: req.user._id,
      dueDate: parsed.data.dueDate,
      reason: parsed.data.reason,
    });

    res.json({
      message: "Due date updated successfully.",
      sale,
    });
  } catch (error) {
    next(error);
  }
}

export async function getDueHistory(req, res, next) {
  try {
    if (!validId(req.params.saleId)) {
      return res.status(400).json({ message: "Invalid sale ID." });
    }

    const history = await getDueDateHistory(
      req.params.shopId,
      req.params.saleId
    );

    res.json({ history });
  } catch (error) {
    next(error);
  }
}
