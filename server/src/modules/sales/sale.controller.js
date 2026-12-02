
import mongoose from "mongoose";
import {
  createSaleSchema,
} from "./sale.validation.js";
import {
  createSale,
  listSales,
  getSaleById,
} from "./sale.service.js";

export async function addSale(req, res, next) {
  try {
    const parsed = createSaleSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        message: "Invalid sale details.",
        errors: parsed.error.issues,
      });
    }

    const sale = await createSale({
      shopId: req.params.shopId,
      userId: req.user._id,
      idempotencyKey: req.get("Idempotency-Key"),
      data: parsed.data,
    });

    return res.status(201).json({
      message: "Sale created successfully.",
      sale,
    });
  } catch (error) {
    next(error);
  }
}

export async function getSales(req, res, next) {
  try {
    const sales = await listSales(req.params.shopId, {
      status: req.query.status,
      customerId: req.query.customerId,
    });

    res.json({ sales });
  } catch (error) {
    next(error);
  }
}

export async function getSale(req, res, next) {
  try {
    const { saleId } = req.params;

    if (!mongoose.isValidObjectId(saleId)) {
      return res.status(400).json({
        message: "Invalid sale ID.",
      });
    }

    const sale = await getSaleById(
      req.params.shopId,
      saleId
    );

    if (!sale) {
      return res.status(404).json({
        message: "Sale not found.",
      });
    }

    res.json({ sale });
  } catch (error) {
    next(error);
  }
}
