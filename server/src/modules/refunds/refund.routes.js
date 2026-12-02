import { Router } from "express";
import {
  requireAuth,
  requireShopRole,
} from "../../middleware/auth.middleware.js";
import { validate } from "../../middleware/validate.middleware.js";
import { createRefundSchema } from "./refund.validation.js";
import {
  addRefund,
  getRefunds,
  getFinancialSummary,
} from "./refund.controller.js";

const router = Router({ mergeParams: true });

router.use(requireAuth);
router.use(requireShopRole("owner", "manager", "accountant"));

router.get("/summary", getFinancialSummary);
router.get("/", getRefunds);
router.post("/", validate(createRefundSchema), addRefund);

export default router;