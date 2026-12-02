import { z } from "zod";

export const updateShopSettingsSchema = z.object({
  businessName: z.string().trim().max(150).optional(),
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().email().or(z.literal("")).optional(),
  address: z.string().trim().max(500).optional(),
  gstNumber: z.string().trim().max(20).optional(),
  currency: z.literal("INR").optional(),
  timezone: z.string().trim().min(1).max(100).optional(),
  invoicePrefix: z.string().trim().min(1).max(10).optional(),
  defaultLowStockThreshold: z.number().min(0).max(100000).optional(),
  invoiceNotes: z.string().trim().max(1000).optional(),
}).strict();