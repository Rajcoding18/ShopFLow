import {
  createRefund,
  listSaleRefunds,
  getSaleFinancialSummary,
} from "./refund.service.js";

export async function addRefund(req, res) {
  const result = await createRefund({
    shopId: req.params.shopId,
    saleId: req.params.saleId,
    returnId: req.body.returnId,
    amount: req.body.amount,
    method: req.body.method,
    reference: req.body.reference,
    reason: req.body.reason,
    idempotencyKey: req.get("Idempotency-Key"),
    userId: req.user._id,
    ipAddress: req.ip,
  });

  res.status(201).json({
    success: true,
    message: "Refund recorded successfully",
    data: result,
  });
}

export async function getRefunds(req, res) {
  const refunds = await listSaleRefunds(
    req.params.shopId,
    req.params.saleId
  );

  res.json({ success: true, data: refunds });
}

export async function getFinancialSummary(req, res) {
  const summary = await getSaleFinancialSummary(
    req.params.shopId,
    req.params.saleId
  );

  res.json({ success: true, data: summary });
}