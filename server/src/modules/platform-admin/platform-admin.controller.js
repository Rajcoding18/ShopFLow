// import {
//   listPlatformShops,
// } from "../subscriptions/subscription.service.js";

// export async function getPlatformShops(req, res, next) {
//   try {
//     const shops = await listPlatformShops();

//     res.json({
//       success: true,
//       count: shops.length,
//       data: shops,
//     });
//   } catch (error) {
//     next(error);
//   }
// }



import mongoose from "mongoose";

import ShopSubscription from "../subscriptions/subscription.model.js";

import {
  listPlatformShops,
  listAllPlans,
  createPlan,
  updatePlan,
  assignSubscription,
} from "../subscriptions/subscription.service.js";

import {
  createPlanSchema,
  updatePlanSchema,
  assignSubscriptionSchema,
} from "../subscriptions/subscription.validation.js";

function validate(schema, data) {
  const result = schema.safeParse(data);

  if (!result.success) {
    const error = new Error("Validation failed");
    error.statusCode = 400;
    error.details = result.error.flatten();
    throw error;
  }

  return result.data;
}

function handleError(res, error) {
  const status = error.statusCode || 500;

  return res.status(status).json({
    success: false,
    message: error.message || "An unexpected error occurred",
    ...(error.details ? { details: error.details } : {}),
  });
}

export async function getPlatformOverview(req, res) {
  try {
    const [shops, plans] = await Promise.all([
      listPlatformShops(),
      listAllPlans(),
    ]);

    return res.json({
      success: true,
      data: {
        totalShops: shops.length,
        totalPlans: plans.length,
        activePlans: plans.filter((plan) => plan.isActive).length,
        shops,
      },
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function getPlatformPlans(req, res) {
  try {
    const plans = await listAllPlans();

    return res.json({
      success: true,
      data: plans,
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function createPlatformPlan(req, res) {
  try {
    const data = validate(createPlanSchema, req.body);
    const plan = await createPlan(data);

    return res.status(201).json({
      success: true,
      data: plan,
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function updatePlatformPlan(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.planId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid plan ID",
      });
    }

    const data = validate(updatePlanSchema, req.body);
    const plan = await updatePlan(req.params.planId, data);

    return res.json({
      success: true,
      data: plan,
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function assignShopSubscription(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.shopId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid shop ID",
      });
    }

    const data = validate(assignSubscriptionSchema, req.body);

    const subscription = await assignSubscription(
      req.params.shopId,
      data,
      req.user._id
    );

    return res.json({
      success: true,
      message: "Subscription assigned successfully",
      data: subscription,
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function updateShopSubscriptionStatus(req, res) {
  try {
    const { shopId } = req.params;
    const { status } = req.body;

    if (!mongoose.isValidObjectId(shopId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid shop ID",
      });
    }

    const allowedStatuses = [
      "trialing",
      "active",
      "past_due",
      "suspended",
      "cancelled",
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid subscription status",
      });
    }

    const subscription = await ShopSubscription.findOneAndUpdate(
      { shopId },
      { $set: { status, assignedBy: req.user._id } },
      { new: true, runValidators: true }
    ).populate("planId");

    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: "This shop does not have an assigned subscription yet",
      });
    }

    return res.json({
      success: true,
      message: `Subscription status updated to ${status}`,
      data: subscription,
    });
  } catch (error) {
    return handleError(res, error);
  }
}
