import { Router } from "express";

import {
  addProduct,
  listProducts,
  editProduct,
  changeStock,
  getStockHistory,
  archiveProduct,
  getLowStockProducts,
  getShopStockMovements,
} from "./product.controller.js";


import {
  createProductSchema,
  updateProductSchema,
  stockAdjustmentSchema,
} from "./product.validation.js";

import { validateBody } from "../../middleware/validate.middleware.js";
import {
  requireAuth,
  requireShopRole,
} from "../../middleware/auth.middleware.js";

const router = Router({ mergeParams: true });

router.use(requireAuth);


router.get("/", requireShopRole(), listProducts);

router.post(
  "/",
  requireShopRole("owner", "manager", "inventory"),
  validateBody(createProductSchema),
  addProduct
);

router.patch(
  "/:productId",
  requireShopRole("owner", "manager", "inventory"),
  validateBody(updateProductSchema),
  editProduct
);

router.post(
  "/:productId/stock-movements",
  requireShopRole("owner", "manager", "inventory"),
  validateBody(stockAdjustmentSchema),
  changeStock
);

router.get(
  "/low-stock",
  requireShopRole(),
  getLowStockProducts
);

router.get(
  "/stock-movements",
  requireShopRole(),
  getShopStockMovements
);

router.delete(
  "/:productId",
  requireShopRole("owner", "manager", "inventory"),
  archiveProduct
);

router.get(
  "/:productId/stock-movements",
  requireShopRole(),
  getStockHistory
);

export default router;