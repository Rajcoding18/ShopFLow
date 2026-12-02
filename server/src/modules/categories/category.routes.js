import { Router } from "express";

import {
  createCategory,
  getCategories,
  updateCategory,
  archiveCategory,
} from "./category.controller.js";

import {
  createCategorySchema,
  updateCategorySchema,
} from "./category.validation.js";

import { validateBody } from "../../middleware/validate.middleware.js";

import {
  requireAuth,
  requireShopRole,
} from "../../middleware/auth.middleware.js";

const router = Router({ mergeParams: true });

router.use(requireAuth);

// Any active shop member can view categories.
router.get("/", requireShopRole(), getCategories);

// Only owners, managers and inventory staff can manage categories.
router.post(
  "/",
  requireShopRole("owner", "manager", "inventory"),
  validateBody(createCategorySchema),
  createCategory
);

router.patch(
  "/:categoryId",
  requireShopRole("owner", "manager", "inventory"),
  validateBody(updateCategorySchema),
  updateCategory
);

router.delete(
  "/:categoryId",
  requireShopRole("owner", "manager", "inventory"),
  archiveCategory
);

export default router;