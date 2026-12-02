import { Router } from "express";
import {
  createInvoice,
  getInvoiceDetails,
  getInvoiceList,
  downloadInvoicePDF,
} from "./invoice.controller.js";

import { requireShopRole } from "../../middleware/auth.middleware.js";

// const router = Router();
const router = Router({ mergeParams: true });

router.get("/", requireShopRole(), getInvoiceList);

router.post("/:saleId", requireShopRole(), createInvoice);

router.get("/:saleId", requireShopRole(), getInvoiceDetails);

router.get("/:saleId/pdf", requireShopRole(), downloadInvoicePDF);

export default router;