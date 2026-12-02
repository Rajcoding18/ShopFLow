import { Router } from "express";
import {
  requireAuth,
  requireShopRole,
} from "../../middleware/auth.middleware.js";
import { getAuditLogs } from "./audit.controller.js";

const router = Router({ mergeParams: true });

router.use(requireAuth);
router.use(requireShopRole("owner", "manager"));

router.get("/", getAuditLogs);

export default router;