
import { Router } from "express";
import {
  addSale,
  getSales,
  getSale,
} from "./sale.controller.js";

import {
  requireAuth,
  requireShopRole,
} from "../../middleware/auth.middleware.js";

const router = Router({ mergeParams: true });

router.use(requireAuth);

router.get("/", getSales);
router.get("/:saleId", getSale);

router.post(
  "/",
  requireShopRole("owner", "manager", "cashier"),
  addSale
);

export default router;
