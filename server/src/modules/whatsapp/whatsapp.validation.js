
import { z } from "zod";

export const sendWhatsAppSchema = z.object({
  customerId: z.string().regex(/^[a-f\d]{24}$/i),
  saleId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  messageType: z.enum([
    "invoice",
    "payment_receipt",
    "payment_reminder",
    "overdue_reminder",
    "payment_confirmation",
  ]),
  templateName: z.string().regex(/^[a-z0-9_]+$/).max(100),
  languageCode: z.string().regex(/^[a-z]{2,3}_[A-Z]{2}$/).max(10),
});
