import mongoose from "mongoose";
import Sale from "../sales/sale.model.js";
import Payment from "../sales/payment.model.js";
import SalesReturn from "../returns/sales-return.model.js";
import Refund from "./refunds.model.js";
import { writeAuditLog } from "../audit/audit.service.js";

const roundMoney = (value) => Math.round((value + Number.EPSILON) * 100) / 100;

function httpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

export async function createRefund({
  shopId,
  saleId,
  returnId,
  amount,
  method,
  reference = "",
  reason = "",
  idempotencyKey,
  userId,
  ipAddress = "",
}) {
  if (!idempotencyKey || idempotencyKey.length > 150) {
    throw httpError("A valid Idempotency-Key header is required", 400);
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    throw httpError("Refund amount must be greater than zero", 400);
  }

  const session = await mongoose.startSession();

  try {
    let result;

    await session.withTransaction(async () => {
      const existingRefund = await Refund.findOne({
        shopId,
        idempotencyKey,
      }).session(session);

      if (existingRefund) {
        result = existingRefund;
        return;
      }

      const sale = await Sale.findOne({
        _id: saleId,
        shopId,
      }).session(session);

      if (!sale) {
        throw httpError("Sale not found", 404);
      }

      if (sale.status !== "completed") {
        throw httpError("Only completed sales can be refunded", 400);
      }

      const salesReturn = await SalesReturn.findOne({
        _id: returnId,
        shopId,
        saleId: sale._id,
        status: "completed",
      }).session(session);

      if (!salesReturn) {
        throw httpError("Return record not found for this sale", 404);
      }

      const refundAmount = roundMoney(amount);

      const paymentTotals = await Payment.aggregate([
        {
          $match: {
            shopId: sale.shopId,
            saleId: sale._id,
          },
        },
        {
          $group: {
            _id: null,
            total: { $sum: "$amount" },
          },
        },
      ]).session(session);

      const totalReceived = roundMoney(paymentTotals[0]?.total || 0);
      const saleRefunded = roundMoney(sale.refundedAmount || 0);
      const returnRefunded = roundMoney(salesReturn.refundedAmount || 0);

      const saleRefundCapacity = roundMoney(totalReceived - saleRefunded);
      const returnRefundCapacity = roundMoney(
        salesReturn.returnValue - returnRefunded
      );

      if (refundAmount > saleRefundCapacity) {
        throw httpError(
          `Refund exceeds net payments received. Maximum available: ${saleRefundCapacity}`,
          400
        );
      }

      if (refundAmount > returnRefundCapacity) {
        throw httpError(
          `Refund exceeds the remaining value of this return. Maximum available: ${returnRefundCapacity}`,
          400
        );
      }

      // Update both documents in the same transaction.
      // These writes also help serialize concurrent refund attempts.
      const saleUpdate = await Sale.updateOne(
        {
          _id: sale._id,
          shopId,
          refundedAmount: saleRefunded,
        },
        {
          $inc: { refundedAmount: refundAmount },
        },
        { session }
      );

      if (saleUpdate.modifiedCount !== 1) {
        throw httpError("Sale changed concurrently. Please retry.", 409);
      }

      const returnUpdate = await SalesReturn.updateOne(
        {
          _id: salesReturn._id,
          shopId,
          saleId: sale._id,
          refundedAmount: returnRefunded,
        },
        {
          $inc: { refundedAmount: refundAmount },
        },
        { session }
      );

      if (returnUpdate.modifiedCount !== 1) {
        throw httpError("Return changed concurrently. Please retry.", 409);
      }

      const [created] = await Refund.create(
        [
          {
            shopId,
            saleId: sale._id,
            returnId: salesReturn._id,
            amount: refundAmount,
            method,
            reference,
            reason,
            idempotencyKey,
            refundedBy: userId,
            status: "completed",
          },
        ],
        { session }
      );

      await writeAuditLog({
        shopId,
        actorId: userId,
        action: "refund.created",
        entityType: "Refund",
        entityId: created._id,
        details: {
          saleId: String(sale._id),
          returnId: String(salesReturn._id),
          amount: refundAmount,
          method,
        },
        ipAddress,
        session,
      });

      result = created;
    });

    return result;
  } catch (error) {
    // A concurrent retry with the same idempotency key may hit the unique index.
    if (error?.code === 11000) {
      const existingRefund = await Refund.findOne({
        shopId,
        idempotencyKey,
      });

      if (existingRefund) return existingRefund;
    }

    throw error;
  } finally {
    await session.endSession();
  }
}

export async function listSaleRefunds(shopId, saleId) {
  return Refund.find({ shopId, saleId })
    .populate("refundedBy", "name email")
    .sort({ createdAt: -1 })
    .lean();
}

export async function getSaleFinancialSummary(shopId, saleId) {
  const sale = await Sale.findOne({ _id: saleId, shopId }).lean();

  if (!sale) {
    throw httpError("Sale not found", 404);
  }

  const [payments, returns, refunds] = await Promise.all([
    Payment.aggregate([
      { $match: { shopId: sale.shopId, saleId: sale._id } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
    SalesReturn.aggregate([
      {
        $match: {
          shopId: sale.shopId,
          saleId: sale._id,
          status: "completed",
        },
      },
      { $group: { _id: null, total: { $sum: "$returnValue" } } },
    ]),
    Refund.aggregate([
      {
        $match: {
          shopId: sale.shopId,
          saleId: sale._id,
          status: "completed",
        },
      },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
  ]);

  const totalReceived = roundMoney(payments[0]?.total || 0);
  const returnedValue = roundMoney(returns[0]?.total || 0);
  const totalRefunded = roundMoney(refunds[0]?.total || 0);

  const adjustedTotal = roundMoney(
    Math.max(0, sale.total - returnedValue)
  );

  const netPaid = roundMoney(totalReceived - totalRefunded);
  const outstandingBalance = roundMoney(
    Math.max(0, adjustedTotal - netPaid)
  );

  let paymentStatus = "unpaid";

  if (outstandingBalance === 0) {
    paymentStatus = "paid";
  } else if (netPaid > 0) {
    paymentStatus = "partial";
  }

  return {
    saleId: sale._id,
    saleTotal: sale.total,
    returnedValue,
    adjustedTotal,
    totalReceived,
    totalRefunded,
    netPaid,
    outstandingBalance,
    paymentStatus,
    overdue: Boolean(
      outstandingBalance > 0 &&
      sale.dueDate &&
      new Date(sale.dueDate).getTime() < Date.now()
    ),
  };
}