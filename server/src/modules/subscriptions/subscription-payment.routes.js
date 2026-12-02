
import { Router } from "express";

import {
  createPayment,
  getPayments,
  changePaymentStatus,
} from "./subscription-payment.controller.js";

import {
  requireAuth,
  requirePlatformAdmin,
} from "../../middleware/auth.middleware.js";

const router = Router();

router.use(requireAuth);
router.use(requirePlatformAdmin);

// View all subscription payments, or filter by shop ID.
router.get("/", getPayments);

// Record a new subscription payment.
router.post("/", createPayment);

// Update a payment's status.
router.patch("/:paymentId/status", changePaymentStatus);

export default router;
