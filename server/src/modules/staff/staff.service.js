import mongoose from "mongoose";
import User from "../auth/user.model.js";
import Membership from "../shops/membership.model.js";
import { assertWithinPlanLimit } from "../subscriptions/entitlement.service.js";

const allowedRoles = ["manager", "cashier", "inventory", "accountant"];

export async function listStaff(shopId) {
  return Membership.find({ shopId, isActive: true })
    .populate("userId", "name email")
    .sort({ createdAt: -1 })
    .lean();
}

export async function addStaff(shopId, email, role, addedBy) {
  if (!allowedRoles.includes(role)) {
    const error = new Error("Invalid staff role");
    error.statusCode = 400;
    throw error;
  }
  await assertWithinPlanLimit(shopId, "staff");
  const user = await User.findOne({ email: email.toLowerCase() });

  if (!user) {
    const error = new Error(
      "No registered user found with this email. Ask them to register first."
    );
    error.statusCode = 404;
    throw error;
  }

  const existing = await Membership.findOne({
    shopId,
    userId: user._id,
  });

  if (existing?.isActive) {
    const error = new Error("This user is already an active member");
    error.statusCode = 409;
    throw error;
  }

  if (existing) {
    existing.role = role;
    existing.isActive = true;
    existing.addedBy = addedBy;
    await existing.save();
    return existing;
  }

  return Membership.create({
    shopId,
    userId: user._id,
    role,
    isActive: true,
    addedBy,
  });
}

export async function updateStaffRole(shopId, membershipId, role) {
  if (!allowedRoles.includes(role)) {
    const error = new Error("Invalid staff role");
    error.statusCode = 400;
    throw error;
  }

  if (!mongoose.isValidObjectId(membershipId)) {
    const error = new Error("Invalid membership ID");
    error.statusCode = 400;
    throw error;
  }

  const membership = await Membership.findOne({
    _id: membershipId,
    shopId,
    isActive: true,
  });

  if (!membership) {
    const error = new Error("Active staff member not found");
    error.statusCode = 404;
    throw error;
  }

  // Shop staff endpoints cannot change an owner's role.
  if (membership.role === "owner") {
    const error = new Error("The shop owner's role cannot be changed here");
    error.statusCode = 403;
    throw error;
  }

  membership.role = role;
  await membership.save();

  return membership;
}

export async function deactivateStaff(shopId, membershipId) {
  if (!mongoose.isValidObjectId(membershipId)) {
    const error = new Error("Invalid membership ID");
    error.statusCode = 400;
    throw error;
  }

  const membership = await Membership.findOne({
    _id: membershipId,
    shopId,
    isActive: true,
  });

  if (!membership) {
    const error = new Error("Active staff member not found");
    error.statusCode = 404;
    throw error;
  }

  if (membership.role === "owner") {
    const error = new Error("The shop owner cannot be deactivated here");
    error.statusCode = 403;
    throw error;
  }

  membership.isActive = false;
  await membership.save();

  return { message: "Staff access deactivated successfully" };
}