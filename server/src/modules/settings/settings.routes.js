
import { Router } from "express";

import {
  requireAuth,
  requireShopRole,
} from "../../middleware/auth.middleware.js";

import { validateBody } from "../../middleware/validate.middleware.js";

import { updateShopSettingsSchema } from "./settings.validation.js";

import {
  readSettings,
  saveSettings,
} from "./settings.controller.js";

const router = Router({ mergeParams: true });

router.use(requireAuth);

router.get(
  "/",
  requireShopRole("owner", "manager", "accountant"),
  readSettings
);

router.patch(
  "/",
  requireShopRole("owner", "manager"),
  validateBody(updateShopSettingsSchema),
  saveSettings
);

export default router;
