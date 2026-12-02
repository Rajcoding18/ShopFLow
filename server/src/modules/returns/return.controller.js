import {
  createSalesReturn,
  listSalesReturns,
} from "./return.service.js";

export async function addSalesReturn(req, res) {
  const result = await createSalesReturn({
    shopId: req.params.shopId,
    saleId: req.params.saleId,
    items: req.body.items,
    reason: req.body.reason,
    userId: req.user._id,
    ipAddress: req.ip,
  });

  res.status(201).json({
    success: true,
    message: "Sales return recorded successfully",
    data: result,
  });
}

export async function getSalesReturns(req, res) {
  const result = await listSalesReturns(
    req.params.shopId,
    req.params.saleId
  );

  res.json({ success: true, data: result });
}