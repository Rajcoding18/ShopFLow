import { Router } from "express";
import {
  requireAuth,
  requireShopRole,
} from "../../middleware/auth.middleware.js";
import { validate } from "../../middleware/validate.middleware.js";
import { createReturnSchema } from "./return.validation.js";
import {
  addSalesReturn,
  getSalesReturns,
} from "./return.controller.js";

const router = Router({ mergeParams: true });

router.use(requireAuth);
router.use(requireShopRole("owner", "manager", "cashier"));

router.post(
  "/",
  validate(createReturnSchema),
  addSalesReturn
);

router.get("/", getSalesReturns);

export default router;