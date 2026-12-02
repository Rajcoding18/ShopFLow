import { Router } from "express";
import { requireFeature } from "../../middleware/subscription.middleware.js";
import { FEATURES } from "../subscriptions/feature.keys.js";

import {
  addPurchase,
  getPurchases,
  getPurchase,
} from "./purchase.controller.js";

import {
  requireAuth,
  requireShopRole,
} from "../../middleware/auth.middleware.js";

const router = Router({ mergeParams: true });

router.use(requireAuth);
router.use(requireShopRole("owner", "manager", "inventory"));

router.get("/", getPurchases);
router.post("/", addPurchase);
router.get("/:purchaseId", getPurchase);

router.post(
  "/",
  requireAuth,
  requireShopRole("owner", "manager", "inventory"),
  requireFeature(FEATURES.PURCHASE_MANAGEMENT),
  addPurchase
);

export default router;