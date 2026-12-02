import { z } from "zod";

const limitSchema = z.number().int().min(-1);

export const createPlanSchema = z.object({
  name: z.string().trim().min(2).max(80),
  code: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/),
  description: z.string().max(500).optional(),
  monthlyPrice: z.number().min(0),
  yearlyPrice: z.number().min(0),
  limits: z
    .object({
      products: limitSchema.optional(),
      customers: limitSchema.optional(),
      staff: limitSchema.optional(),
    })
    .optional(),
  features: z.array(z.string().trim().min(1).max(80)).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

export const updatePlanSchema = createPlanSchema.partial();

export const assignSubscriptionSchema = z.object({
  planId: z.string().regex(/^[a-f\d]{24}$/i),
  status: z
    .enum(["trialing", "active", "past_due", "suspended", "cancelled"])
    .optional(),
  billingCycle: z.enum(["monthly", "yearly"]).optional(),
  currentPeriodEnd: z.string().datetime().nullable().optional(),
  trialEndsAt: z.string().datetime().nullable().optional(),
  cancelAtPeriodEnd: z.boolean().optional(),
  notes: z.string().max(1000).optional(),
});