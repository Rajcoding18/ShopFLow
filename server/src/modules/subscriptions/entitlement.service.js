
import Product from "../products/product.model.js";
import Customer from "../customers/customer.model.js";
import Membership from "../shops/membership.model.js";
import ShopSubscription from "./subscription.model.js";

const RESOURCE_CONFIG = {
  products: {
    label: "products",
    limitKey: "products",
    model: Product,
  },
  customers: {
    label: "customers",
    limitKey: "customers",
    model: Customer,
  },
  staff: {
    label: "staff members",
    limitKey: "staff",
    model: Membership,
  },
};

function createError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

export async function getActiveSubscription(shopId) {
  const subscription = await ShopSubscription.findOne({
    shopId,
  }).populate("planId");

  if (!subscription || !subscription.planId) {
    throw createError(
      "This shop has no subscription plan assigned.",
      403
    );
  }

  const now = new Date();

  if (
    !["active", "trialing"].includes(subscription.status)
  ) {
    throw createError(
      "Your subscription is not active. Please contact the shop administrator.",
      403
    );
  }

  if (
    subscription.status === "trialing" &&
    subscription.trialEndsAt &&
    new Date(subscription.trialEndsAt) < now
  ) {
    throw createError(
      "Your free trial has expired. Please upgrade your plan.",
      403
    );
  }

  if (
    subscription.currentPeriodEnd &&
    new Date(subscription.currentPeriodEnd) < now
  ) {
    throw createError(
      "Your subscription period has expired. Please renew your plan.",
      403
    );
  }

  if (subscription.planId.isActive === false) {
    throw createError(
      "This subscription plan is no longer active.",
      403
    );
  }

  return subscription;
}

export async function assertWithinPlanLimit(
  shopId,
  resource
) {
  const config = RESOURCE_CONFIG[resource];

  if (!config) {
    throw createError(
      `Unknown subscription resource: ${resource}`,
      400
    );
  }

  const subscription = await getActiveSubscription(shopId);
  const plan = subscription.planId;

  const limit = Number(plan.limits?.[config.limitKey]);

  // -1 means unlimited.
  if (limit === -1) {
    return {
      allowed: true,
      limit: -1,
      current: null,
    };
  }

  if (!Number.isInteger(limit) || limit < 0) {
    throw createError(
      `The plan has an invalid ${config.label} limit.`,
      500
    );
  }

  let current;

  if (resource === "staff") {
    // The shop owner is not counted as an additional staff member.
    current = await Membership.countDocuments({
      shopId,
      isActive: true,
      role: { $in: ["manager", "cashier", "inventory", "accountant"] },
    });
  } else {
    current = await config.model.countDocuments({
      shopId,
      isActive: true,
    });
  }

  if (current >= limit) {
    throw createError(
      `Your ${plan.name} plan allows a maximum of ${limit} ${config.label}. Upgrade your plan to add more.`,
      403
    );
  }

  return {
    allowed: true,
    limit,
    current,
  };
}
