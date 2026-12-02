import { Router } from "express";
import { updateShop } from "./shop.controller.js";
import { updateShopSchema } from "./shop.validation.js";
import categoryRoutes from "../categories/category.routes.js";
import productRoutes from "../products/product.routes.js";
import customerRoutes from "../customers/customer.routes.js";
import saleRoutes from "../sales/sale.routes.js";
import paymentRoutes from "../payments/payment.routes.js";
import whatsappRoutes from "../whatsapp/whatsapp.routes.js";
import reminderRoutes from "../reminders/reminder.routes.js";
import reportRoutes from "../reports/report.routes.js";
import supplierRoutes from "../suppliers/supplier.routes.js";
import purchaseRoutes from "../purchases/purchase.routes.js";
import staffRoutes from "../staff/staff.routes.js";
import settingsRoutes from "../settings/settings.routes.js";
import auditRoutes from "../audit/audit.routes.js";
import returnRoutes from "../returns/return.routes.js";
import refundRoutes from "../refunds/refund.routes.js";
import invoiceRoutes from "../invoices/invoice.routes.js";


import {createShop, getMyShops, getShopDetails} from "./shop.controller.js";

import { createShopSchema } from "./shop.validation.js";
import { validateBody } from "../../middleware/validate.middleware.js";
import {requireAuth, requireShopRole} from "../../middleware/auth.middleware.js";

const router = Router();

router.use("/:shopId/audit-logs", auditRoutes);
router.use(requireAuth);
router.use("/:shopId/categories", categoryRoutes);
router.use("/:shopId/products", productRoutes);
router.use("/:shopId/customers", customerRoutes);
router.use("/:shopId/sales", saleRoutes);
router.use("/:shopId/payments", paymentRoutes);
router.use("/:shopId/whatsapp", whatsappRoutes);
router.use("/:shopId/reminders", reminderRoutes);
router.use("/:shopId/reports", reportRoutes);
router.use("/:shopId/suppliers", supplierRoutes);
router.use("/:shopId/purchases", purchaseRoutes);
router.use("/:shopId/staff", staffRoutes);
router.use("/:shopId/settings", settingsRoutes);
router.use("/:shopId/audit-logs", auditRoutes);
router.use("/:shopId/sales/:saleId/returns", returnRoutes);
router.use("/:shopId/sales/:saleId/refunds", refundRoutes);
router.use("/:shopId/invoices", invoiceRoutes);


router.get("/", getMyShops);
router.post("/", validateBody(createShopSchema), createShop);

// A user must have an active membership in this specific shop.
router.get("/:shopId", requireShopRole(), getShopDetails);

router.patch(
  "/:shopId",
  requireShopRole("owner", "manager"),
  validateBody(updateShopSchema),
  updateShop
);

export default router;