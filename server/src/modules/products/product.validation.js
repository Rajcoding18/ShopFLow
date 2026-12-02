import { z } from "zod";

const productFields = {
  name: z.string().trim().min(2).max(150),
  categoryId: z.string().regex(/^[a-f\d]{24}$/i),
  sku: z.string().trim().min(1).max(50).optional(),
  barcode: z.string().trim().min(1).max(100).optional(),
  unit: z.enum([
    "piece", "kg", "g", "litre", "ml",
    "pack", "box", "dozen", "meter",
  ]),
  costPrice: z.number().finite().min(0),
  sellingPrice: z.number().finite().min(0),
  lowStockThreshold: z.number().finite().min(0).optional(),
};

export const createProductSchema = z.object({
  ...productFields,
  openingStock: z.number().finite().min(0).default(0),
}).strict();

export const updateProductSchema = z.object({
  name: productFields.name.optional(),
  categoryId: productFields.categoryId.optional(),
  sku: productFields.sku,
  barcode: productFields.barcode,
  unit: productFields.unit.optional(),
  costPrice: productFields.costPrice.optional(),
  sellingPrice: productFields.sellingPrice.optional(),
  lowStockThreshold: productFields.lowStockThreshold,
}).strict().refine(
  (data) => Object.keys(data).length > 0,
  { message: "Provide at least one field to update" }
);

export const stockAdjustmentSchema = z.object({
  quantityChange: z.number().finite().refine(
    (value) => value !== 0,
    "Quantity change cannot be zero"
  ),
  type: z.enum(["receipt", "adjustment", "damage", "return"]),
  reason: z.string().trim().min(3).max(300),
}).strict();