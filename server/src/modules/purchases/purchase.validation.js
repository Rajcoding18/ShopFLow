import { z } from "zod";

export const createPurchaseSchema = z.object({
  supplierId: z.string().regex(/^[a-f\d]{24}$/i),
  items: z
    .array(
      z.object({
        productId: z.string().regex(/^[a-f\d]{24}$/i),
        quantity: z.number().positive(),
        costPrice: z.number().min(0).optional(),
      })
    )
    .min(1),
  discount: z.number().min(0).optional().default(0),
  amountPaid: z.number().min(0).optional().default(0),
  notes: z.string().max(1000).optional().default(""),
});