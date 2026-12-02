import { Router } from "express";

import {
  publicPlans,
  currentSubscription,
  shopUsage,
  assignPlan,
} from "./subscription.controller.js";

import {
  requireAuth,
  requireShopRole,
} from "../../middleware/auth.middleware.js";

const router = Router();

// Public: show active plans.
router.get("/plans", publicPlans);

// Signed-in shop owner or manager: view subscription and usage.
router.get(
  "/shops/:shopId/current",
  requireAuth,
  requireShopRole("owner", "manager"),
  currentSubscription
);

router.get(
  "/shops/:shopId/usage",
  requireAuth,
  requireShopRole("owner", "manager"),
  shopUsage
);

// Only the owner of the selected shop can change its plan.
// This is manual activation for development, not payment verification.
router.post(
  "/shops/:shopId/assign",
  requireAuth,
  requireShopRole("owner"),
  assignPlan
);

export default router;