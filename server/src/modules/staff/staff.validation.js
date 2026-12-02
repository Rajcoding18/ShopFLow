import { z } from "zod";

const staffRoles = ["manager", "cashier", "inventory", "accountant"];

export const addStaffSchema = z.object({
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
  role: z.enum(staffRoles),
});

export const updateStaffRoleSchema = z.object({
  role: z.enum(staffRoles),
});

export const staffIdSchema = z.object({
  membershipId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid membership ID"),
});