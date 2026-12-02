
import mongoose from "mongoose";
import Sale from "../sales/sale.model.js";
import Payment from "../sales/payment.model.js";
import Customer from "../customers/customer.model.js";
import DueDateHistory from "./due-date-history.model.js";

const money = (value) =>
  Math.round((value + Number.EPSILON) * 100) / 100;

function httpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

async function getPaidAmount(saleId, shopId, session) {
  const result = await Payment.aggregate([
    {
      $match: {
        saleId: new mongoose.Types.ObjectId(String(saleId)),
        shopId: new mongoose.Types.ObjectId(String(shopId)),
      },
    },
    {
      $group: {
        _id: null,
        total: { $sum: "$amount" },
      },
    },
  ]).session(session);

  return money(result[0]?.total || 0);
}

async function updatePaymentStatus(sale, paidAmount, session) {
  const total = money(sale.total);

  const status =
    paidAmount <= 0
      ? "unpaid"
      : paidAmount >= total
        ? "paid"
        : "partial";

  sale.paymentStatus = status;

  if (status === "paid") {
    sale.paidAt = sale.paidAt || new Date();
  } else {
    sale.paidAt = null;
  }

  await sale.save({ session });
}

export async function recordPayment({
  shopId,
  userId,
  saleId,
  idempotencyKey,
  data,
}) {
  if (!idempotencyKey || idempotencyKey.length > 200) {
    throw httpError("A valid Idempotency-Key header is required.", 400);
  }

  const existingPayment = await Payment.findOne({
    shopId,
    idempotencyKey,
  });

  if (existingPayment) {
    if (String(existingPayment.saleId) !== String(saleId)) {
      throw httpError(
        "This Idempotency-Key was already used for another payment.",
        409
      );
    }

    return {
      payment: existingPayment,
      duplicate: true,
    };
  }

  const session = await mongoose.startSession();
  let result;

  try {
    await session.withTransaction(async () => {
      const duplicate = await Payment.findOne({
        shopId,
        idempotencyKey,
      }).session(session);

      if (duplicate) {
        if (String(duplicate.saleId) !== String(saleId)) {
          throw httpError(
            "This Idempotency-Key was already used for another payment.",
            409
          );
        }

        result = { payment: duplicate, duplicate: true };
        return;
      }

      const sale = await Sale.findOne({
        _id: saleId,
        shopId,
        status: "completed",
      }).session(session);

      if (!sale) {
        throw httpError("Sale not found or is not payable.", 404);
      }

      const paidBefore = await getPaidAmount(
        sale._id,
        shopId,
        session
      );

      const outstanding = money(sale.total - paidBefore);

      if (outstanding <= 0) {
        throw httpError("This sale is already fully paid.", 409);
      }

      const amount = money(data.amount);

      if (amount > outstanding) {
        throw httpError(
          `Payment exceeds the outstanding balance of ${outstanding}.`,
          400
        );
      }

      const [payment] = await Payment.create(
        [{
          shopId,
          saleId: sale._id,
          customerId: sale.customerId || null,
          amount,
          method: data.method,
          reference: data.reference || "",
          idempotencyKey,
          receivedBy: userId,
        }],
        { session }
      );

      const paidAfter = money(paidBefore + amount);

      await updatePaymentStatus(sale, paidAfter, session);

      result = { payment, duplicate: false };
    });

    return result;
  } finally {
    await session.endSession();
  }
}

export async function getSalePaymentSummary(shopId, saleId) {
  const sale = await Sale.findOne({ _id: saleId, shopId })
    .populate("customerId", "customerCode name phone");

  if (!sale) throw httpError("Sale not found.", 404);

  const payments = await Payment.find({ shopId, saleId })
    .sort({ createdAt: 1 });

  const paidAmount = money(
    payments.reduce((sum, payment) => sum + payment.amount, 0)
  );

  return {
    sale,
    payments,
    total: sale.total,
    paidAmount,
    outstanding: money(sale.total - paidAmount),
  };
}

export async function getCustomerDues(shopId, customerId) {
  const customer = await Customer.findOne({
    _id: customerId,
    shopId,
  });

  if (!customer) throw httpError("Customer not found.", 404);

  const sales = await Sale.find({
    shopId,
    customerId,
    status: "completed",
  }).sort({ createdAt: -1 });

  const dues = [];

  for (const sale of sales) {
    const payments = await Payment.find({
      shopId,
      saleId: sale._id,
    });

    const paidAmount = money(
      payments.reduce((sum, payment) => sum + payment.amount, 0)
    );

    const outstanding = money(sale.total - paidAmount);

    if (outstanding > 0) {
      dues.push({
        saleId: sale._id,
        saleNumber: sale.saleNumber,
        saleDate: sale.createdAt,
        dueDate: sale.dueDate,
        total: sale.total,
        paidAmount,
        outstanding,
      });
    }
  }

  return {
    customer,
    dues,
    totalOutstanding: money(
      dues.reduce((sum, due) => sum + due.outstanding, 0)
    ),
  };
}


export async function listCustomerDues(shopId) {
  const customers = await Customer.find({
    shopId,
    isActive: true,
  }).select("_id customerCode name phone");

  const results = [];

  for (const customer of customers) {
    const summary = await getCustomerDues(shopId, customer._id);

    if (summary.totalOutstanding > 0) {
      for (const due of summary.dues) {
        results.push({
          ...due,
          customer: {
            _id: summary.customer._id,
            customerCode: summary.customer.customerCode,
            name: summary.customer.name,
            phone: summary.customer.phone,
          },
        });
      }
    }
  }

  return results;
}


export async function changeSaleDueDate({
  shopId,
  saleId,
  userId,
  dueDate,
  reason,
}) {
  const session = await mongoose.startSession();
  let updatedSale;

  try {
    await session.withTransaction(async () => {
      const sale = await Sale.findOne({
        _id: saleId,
        shopId,
        status: "completed",
      }).session(session);

      if (!sale) throw httpError("Sale not found.", 404);

      const paidAmount = await getPaidAmount(
        sale._id,
        shopId,
        session
      );

      if (paidAmount >= sale.total) {
        throw httpError(
          "The due date cannot be changed for a fully paid sale.",
          409
        );
      }

      const previousDueDate = sale.dueDate || null;
      const newDueDate = new Date(dueDate);

      if (Number.isNaN(newDueDate.getTime())) {
        throw httpError("Invalid due date.", 400);
      }

      if (
        previousDueDate &&
        previousDueDate.getTime() === newDueDate.getTime()
      ) {
        throw httpError("Choose a different due date.", 400);
      }

      await DueDateHistory.create(
        [{
          shopId,
          saleId: sale._id,
          previousDueDate,
          newDueDate,
          reason: reason || "",
          changedBy: userId,
        }],
        { session }
      );

      sale.dueDate = newDueDate;
      sale.dueDateUpdatedAt = new Date();

      await sale.save({ session });
      updatedSale = sale;
    });

    return updatedSale;
  } finally {
    await session.endSession();
  }
}

export async function getDueDateHistory(shopId, saleId) {
  const sale = await Sale.findOne({ _id: saleId, shopId });

  if (!sale) throw httpError("Sale not found.", 404);

  return DueDateHistory.find({ shopId, saleId })
    .populate("changedBy", "name email")
    .sort({ createdAt: -1 });
}
