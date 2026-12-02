import { Router } from "express";

import {
  addPayment,
  getSalePayments,
  getDues,
  getDuesForCustomer,
  updateDueDate,
  getDueHistory,
} from "./payment.controller.js";

import {
  requireAuth,
  requireShopRole,
} from "../../middleware/auth.middleware.js";

const router = Router({ mergeParams: true });

router.use(requireAuth);

// View outstanding balances.
router.get("/", getDues);
router.get("/dues", getDues);
router.get("/customers/:customerId/dues", getDuesForCustomer);

// Record and view payments for an invoice.
router.post(
  "/sales/:saleId/payments",
  requireShopRole("owner", "manager", "cashier", "accountant"),
  addPayment
);

router.get("/sales/:saleId/payments", getSalePayments);

// Due-date management and audit history.
router.patch(
  "/sales/:saleId/due-date",
  requireShopRole("owner", "manager", "accountant"),
  updateDueDate
);

router.get("/sales/:saleId/due-date-history", getDueHistory);

export default router;
