import { z } from "zod";

export const createRefundSchema = z.object({
  returnId: z.string().regex(/^[a-f\d]{24}$/i),
  amount: z.number().positive().max(100000000),
  method: z.enum([
    "cash",
    "upi",
    "bank_transfer",
    "card",
    "other",
  ]),
  reference: z.string().trim().max(150).optional().default(""),
  reason: z.string().trim().max(500).optional().default(""),
}).strict();