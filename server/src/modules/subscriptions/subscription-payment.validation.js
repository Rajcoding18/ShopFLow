
import { z } from "zod";

export const createSubscriptionPaymentSchema = z.object({
  shopId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid shop ID."),

  amount: z.number().positive().finite(),

  method: z.enum([
    "upi",
    "cash",
    "bank_transfer",
    "other",
  ]),

  reference: z.string().trim().max(200).optional().default(""),

  paidAt: z.string().datetime().optional(),

  notes: z.string().trim().max(1000).optional().default(""),
});

export const updateSubscriptionPaymentStatusSchema = z.object({
  status: z.enum([
    "completed",
    "failed",
    "refunded",
  ]),
  notes: z.string().trim().max(1000).optional(),
});
