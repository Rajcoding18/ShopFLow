import { z } from "zod";

export const createSaleSchema = z.object({
  customerId: z.string().optional().nullable(),

  dueDate: z.union([
    z.string().datetime(),
    z.string().date(),
  ]).optional().nullable(),

  items: z.array(
    z.object({
      productId: z.string().min(1),
      quantity: z.number().positive().finite(),
    })
  ).min(1),

  discount: z.number().min(0).default(0),

  initialPayment: z.number().min(0).default(0),

  paymentMethod: z.enum([
    "cash",
    "upi",
    "card",
    "bank_transfer",
    "other",
  ]).default("cash"),

  paymentReference: z.string().max(200).optional().default(""),
}).superRefine((data, ctx) => {
  const ids = data.items.map((item) => item.productId);

  if (ids.some((id) => !/^[a-f\d]{24}$/i.test(id))) {
    ctx.addIssue({
      code: "custom",
      path: ["items"],
      message: "One or more product IDs are invalid.",
    });
  }

  if (
    data.customerId &&
    !/^[a-f\d]{24}$/i.test(data.customerId)
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["customerId"],
      message: "Customer ID is invalid.",
    });
  }
});
