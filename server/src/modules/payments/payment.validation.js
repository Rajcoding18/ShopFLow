
import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i);

export const recordPaymentSchema = z.object({
  amount: z.number().positive().finite(),
  method: z.enum([
    "cash",
    "upi",
    "card",
    "bank_transfer",
    "other",
  ]),
  reference: z.string().max(200).optional().default(""),
});

export const updateDueDateSchema = z.object({
  dueDate: z.string().datetime(),
  reason: z.string().trim().max(500).optional().default(""),
});

export const customerDuesQuerySchema = z.object({
  customerId: objectId.optional(),
});
