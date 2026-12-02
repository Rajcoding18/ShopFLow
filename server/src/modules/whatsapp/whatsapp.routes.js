import { Router } from "express";
import { requireFeature } from "../../middleware/subscription.middleware.js";
import { FEATURES } from "../subscriptions/feature.keys.js";

import {
  sendWhatsApp,
  getMessages,
} from "./whatsapp.controller.js";

import {
  requireAuth,
  requireShopRole,
} from "../../middleware/auth.middleware.js";

const router = Router({ mergeParams: true });

router.use(requireAuth);

router.get("/", getMessages);

router.post(
  "/send",
  requireShopRole("owner", "manager"),
  requireFeature(FEATURES.WHATSAPP_REMINDERS),
  sendWhatsApp
);

export default router;
