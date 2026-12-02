import { Router } from "express";

import {
  addSupplier,
  getSuppliers,
  getSupplierById,
  editSupplier,
} from "./supplier.controller.js";

import {
  requireAuth,
  requireShopRole,
} from "../../middleware/auth.middleware.js";

const router = Router({ mergeParams: true });

router.use(requireAuth);
router.use(requireShopRole("owner", "manager", "inventory"));

router.get("/", getSuppliers);
router.post("/", addSupplier);
router.get("/:supplierId", getSupplierById);
router.patch("/:supplierId", editSupplier);

export default router;