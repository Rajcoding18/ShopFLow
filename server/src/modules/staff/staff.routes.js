import { Router } from "express";
import { requireAuth, requireShopRole } from "../../middleware/auth.middleware.js";
// import { validateBody } from "../../middleware/validate.middleware.js";
import { validate } from "../../middleware/validate.middleware.js";
import {
  addStaffSchema,
  updateStaffRoleSchema,
} from "./staff.validation.js";
import {
  getStaff,
  createStaff,
  changeStaffRole,
  removeStaff,
} from "./staff.controller.js";

const router = Router({ mergeParams: true });

router.use(requireAuth);
router.use(requireShopRole("owner", "manager"));

router.get("/", getStaff);
router.post("/", validate(addStaffSchema), createStaff);
router.patch("/:membershipId/role", validate(updateStaffRoleSchema), changeStaffRole);

router.patch("/:membershipId/deactivate", removeStaff);

export default router;