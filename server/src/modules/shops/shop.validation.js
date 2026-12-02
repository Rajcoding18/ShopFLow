import { z } from "zod";

export const createShopSchema = z.object({
  name: z.string().trim().min(2).max(150),
  category: z.enum(["small", "medium", "wholesale", "enterprise"]),
  phone: z.string().trim().max(20).optional(),
  address: z.string().trim().max(300).optional(),
});

export const updateShopSchema = z
  .object({
    name: z.string().trim().min(2).max(150).optional(),
    category: z
      .enum(["small", "medium", "wholesale", "enterprise"])
      .optional(),
    phone: z.string().trim().max(20).optional(),
    address: z.string().trim().max(300).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });