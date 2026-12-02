import { z } from "zod";

export const createCustomerSchema = z
  .object({
    name: z.string().trim().min(2).max(150),
    phone: z.string().trim().min(7).max(20),
    address: z.string().trim().max(300).optional(),
    notes: z.string().trim().max(1000).optional(),
    whatsappConsent: z.boolean().optional(),
  })
  .strict();

export const updateCustomerSchema = z
  .object({
    name: z.string().trim().min(2).max(150).optional(),
    phone: z.string().trim().min(7).max(20).optional(),
    address: z.string().trim().max(300).optional(),
    notes: z.string().trim().max(1000).optional(),
    whatsappConsent: z.boolean().optional(),
    whatsappOptOut: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });