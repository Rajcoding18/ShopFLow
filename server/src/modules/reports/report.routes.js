import { Router } from "express";
import { requireFeature } from "../../middleware/subscription.middleware.js";
import { FEATURES } from "../subscriptions/feature.keys.js";

import {
  dashboardReport,
  salesReport,
  inventoryReport,
  paymentReport,
} from "./report.controller.js";

import {
  requireAuth,
  requireShopRole,
} from "../../middleware/auth.middleware.js";

const router = Router({ mergeParams: true });

router.use(requireAuth);

router.use(
  requireShopRole("owner", "manager", "accountant")
);

router.get("/dashboard", dashboardReport);
router.get("/sales", salesReport);
router.get("/inventory", inventoryReport);
router.get("/payments", paymentReport);

router.get(
  "/payments",
  requireAuth,
  requireShopRole("owner", "manager", "accountant"),
  requireFeature(FEATURES.ADVANCED_REPORTS),
  paymentReport
);

export default router;