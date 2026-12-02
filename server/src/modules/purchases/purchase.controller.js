import {
  createPurchase,
  listPurchases,
  getPurchaseById,
} from "./purchase.service.js";

import { createPurchaseSchema } from "./purchase.validation.js";

function getUserId(req) {
  return req.user?.userId || req.user?.id || req.user?._id;
}

export async function addPurchase(req, res, next) {
  try {
    const result = createPurchaseSchema.safeParse(req.body);

    if (!result.success) {
      const error = new Error("Invalid purchase data");
      error.statusCode = 400;
      error.details = result.error.flatten();
      throw error;
    }

    const idempotencyKey = req.get("Idempotency-Key");

    if (
      idempotencyKey &&
      (idempotencyKey.length > 150 || !idempotencyKey.trim())
    ) {
      const error = new Error("Invalid Idempotency-Key header");
      error.statusCode = 400;
      throw error;
    }

    const purchase = await createPurchase(
      req.params.shopId,
      getUserId(req),
      result.data,
      idempotencyKey
    );

    res.status(201).json({
      success: true,
      data: purchase,
    });
  } catch (error) {
    next(error);
  }
}

export async function getPurchases(req, res, next) {
  try {
    const purchases = await listPurchases(req.params.shopId, {
      supplierId: req.query.supplierId,
      status: req.query.status,
    });

    res.json({
      success: true,
      count: purchases.length,
      data: purchases,
    });
  } catch (error) {
    next(error);
  }
}

export async function getPurchase(req, res, next) {
  try {
    const purchase = await getPurchaseById(
      req.params.shopId,
      req.params.purchaseId
    );

    res.json({ success: true, data: purchase });
  } catch (error) {
    next(error);
  }
}