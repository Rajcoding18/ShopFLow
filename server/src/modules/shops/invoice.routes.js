
import { Router } from "express";

import {
  createInvoice,
  getInvoiceDetails,
  getInvoiceList,
  downloadInvoicePDF,
} from "./invoice.controller.js";

import { requireAuth, requireShopRole } from "../../middleware/auth.middleware.js";

const router = Router({ mergeParams: true });

router.use(requireAuth);

router.get(
  "/",
  requireShopRole("owner", "manager", "cashier", "accountant"),
  getInvoiceList
);

router.post(
  "/:saleId",
  requireShopRole("owner", "manager", "cashier", "accountant"),
  createInvoice
);

router.get(
  "/:saleId/pdf",
  requireShopRole("owner", "manager", "cashier", "accountant"),
  downloadInvoicePDF
);

router.get(
  "/:saleId",
  requireShopRole("owner", "manager", "cashier", "accountant"),
  getInvoiceDetails
);

export default router;
