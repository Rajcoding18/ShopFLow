import {
  listStaff,
  addStaff,
  updateStaffRole,
  deactivateStaff,
} from "./staff.service.js";

export async function getStaff(req, res) {
  const staff = await listStaff(req.params.shopId);
  res.json({ success: true, data: staff });
}

export async function createStaff(req, res) {
  const staff = await addStaff(
    req.params.shopId,
    req.body.email,
    req.body.role,
    req.user._id
  );

  res.status(201).json({
    success: true,
    message: "Staff member added successfully",
    data: staff,
  });
}

export async function changeStaffRole(req, res) {
  const staff = await updateStaffRole(
    req.params.shopId,
    req.params.membershipId,
    req.body.role
  );

  res.json({
    success: true,
    message: "Staff role updated successfully",
    data: staff,
  });
}

export async function removeStaff(req, res) {
  const result = await deactivateStaff(
    req.params.shopId,
    req.params.membershipId
  );

  res.json({ success: true, ...result });
}