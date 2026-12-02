
import { Router } from "express";

import {
  getReminderSettings,
  updateReminderSettings,
  getReminderHistory,
} from "./reminder.controller.js";

import {
  requireAuth,
  requireShopRole,
} from "../../middleware/auth.middleware.js";

import { requireFeature } from "../../middleware/subscription.middleware.js";
import { FEATURES } from "../subscriptions/feature.keys.js";

const router = Router({ mergeParams: true });

router.use(requireAuth);

// Get reminder history
router.get("/", getReminderHistory);

// Get reminder settings
router.get("/settings", getReminderSettings);

// Update reminder settings
router.patch(
  "/settings",
  requireShopRole("owner", "manager"),
  requireFeature(FEATURES.WHATSAPP_REMINDERS),
  updateReminderSettings
);

export default router;
