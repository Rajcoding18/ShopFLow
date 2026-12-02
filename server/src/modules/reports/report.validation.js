import { z } from "zod";

export const reportQuerySchema = z.object({
  from: z.string().date().optional(),
  to: z.string().date().optional(),
});