import { z } from "zod";

export const createReturnSchema = z.object({
  items: z.array(
    z.object({
      productId: z.string().regex(/^[a-f\d]{24}$/i),
      quantity: z.number().int().positive(),
      restock: z.boolean().default(true),
    }).strict()
  ).min(1),
  reason: z.string().trim().max(500).optional().default(""),
}).strict();