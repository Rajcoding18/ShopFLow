import { Router } from "express";
import {
  getPlatformOverview,
  getPlatformPlans,
  createPlatformPlan,
  updatePlatformPlan,
  assignShopSubscription,
  updateShopSubscriptionStatus,
} from "./platform-admin.controller.js";
import subscriptionPaymentRouter from "../subscriptions/subscription-payment.routes.js";
import {
  requireAuth,
  requirePlatformAdmin,
} from "../../middleware/auth.middleware.js";

const router = Router();

// Every route in this file requires platform-admin access.
router.use(requireAuth, requirePlatformAdmin);

router.get("/overview", getPlatformOverview);

router.get("/plans", getPlatformPlans);
router.post("/plans", createPlatformPlan);
router.patch("/plans/:planId", updatePlatformPlan);

router.post("/shops/:shopId/subscription", assignShopSubscription);
router.patch(
  "/shops/:shopId/subscription/status",
  updateShopSubscriptionStatus
);
router.use("/subscription-payments", subscriptionPaymentRouter);

export default router;
