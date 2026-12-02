import { Router } from "express";

import {
  addCustomer,
  listCustomers,
  getCustomer,
  updateCustomer,
  archiveCustomer,
} from "./customer.controller.js";

import {
  createCustomerSchema,
  updateCustomerSchema,
} from "./customer.validation.js";

import { validateBody } from "../../middleware/validate.middleware.js";
import {
  requireAuth,
  requireShopRole,
} from "../../middleware/auth.middleware.js";

const router = Router({ mergeParams: true });

router.use(requireAuth);

router.get("/", requireShopRole(), listCustomers);

router.post(
  "/",
  requireShopRole("owner", "manager", "cashier", "accountant"),
  validateBody(createCustomerSchema),
  addCustomer
);

router.get("/:customerId", requireShopRole(), getCustomer);

router.patch(
  "/:customerId",
  requireShopRole("owner", "manager", "cashier", "accountant"),
  validateBody(updateCustomerSchema),
  updateCustomer
);

router.delete(
  "/:customerId",
  requireShopRole("owner", "manager"),
  archiveCustomer
);

export default router;