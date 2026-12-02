import mongoose from "mongoose";
import SubscriptionPlan from "./plan.model.js";
import ShopSubscription from "./subscription.model.js";
import Shop from "../shops/shop.model.js";
import Product from "../products/product.model.js";
import Customer from "../customers/customer.model.js";
import Membership from "../shops/membership.model.js";

function httpError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

export async function listPublicPlans() {
  return SubscriptionPlan.find({ isActive: true })
    .sort({ sortOrder: 1, monthlyPrice: 1 })
    .lean();
}

export async function createPlan(data) {
  return SubscriptionPlan.create({
    ...data,
    code: data.code.toUpperCase(),
  });
}

export async function listAllPlans() {
  return SubscriptionPlan.find()
    .sort({ sortOrder: 1, createdAt: -1 })
    .lean();
}

export async function updatePlan(planId, updates) {
  const plan = await SubscriptionPlan.findByIdAndUpdate(
    planId,
    {
      ...updates,
      ...(updates.code ? { code: updates.code.toUpperCase() } : {}),
    },
    { new: true, runValidators: true }
  );

  if (!plan) throw httpError("Plan not found", 404);

  return plan;
}

export async function getShopSubscription(shopId) {
  const subscription = await ShopSubscription.findOne({ shopId })
    .populate("planId")
    .lean();

  if (!subscription) {
    return {
      subscription: null,
      message: "No subscription has been assigned to this shop.",
    };
  }

  return { subscription };
}

export async function assignSubscription(shopId, data, adminUserId) {
  if (!mongoose.isValidObjectId(shopId)) {
    throw httpError("Invalid shop ID");
  }

  const [shop, plan] = await Promise.all([
    Shop.findById(shopId).select("_id"),
    SubscriptionPlan.findById(data.planId),
  ]);

  if (!shop) throw httpError("Shop not found", 404);

  if (!plan) {
    throw httpError("Subscription plan not found", 404);
  }

  if (!plan.isActive) {
    throw httpError(
      "This plan is inactive and cannot be assigned.",
      400
    );
  }

  const updates = {
    ...data,
    planId: plan._id,
    assignedBy: adminUserId,
  };

  if (!data.currentPeriodStart) {
    updates.currentPeriodStart = new Date();
  }

  if (data.currentPeriodEnd !== undefined) {
    updates.currentPeriodEnd = data.currentPeriodEnd
      ? new Date(data.currentPeriodEnd)
      : null;
  }

  if (data.trialEndsAt !== undefined) {
    updates.trialEndsAt = data.trialEndsAt
      ? new Date(data.trialEndsAt)
      : null;
  }

  return ShopSubscription.findOneAndUpdate(
    { shopId },
    {
      $set: updates,
      $setOnInsert: {
        shopId,
      },
    },
    {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    }
  ).populate("planId");
}


export async function listPlatformShops() {
  const shops = await Shop.find()
    .select("name category phone address createdBy createdAt")
    .populate("createdBy", "name email createdAt")
    .sort({ createdAt: -1 })
    .lean();

  const shopIds = shops.map((shop) => shop._id);

  const subscriptions = await ShopSubscription.find({
    shopId: { $in: shopIds },
  })
    .populate("planId", "name code")
    .lean();

  const subscriptionByShop = new Map(
    subscriptions.map((item) => [String(item.shopId), item])
  );

  return shops.map((shop) => ({
    ...shop,
    subscription: subscriptionByShop.get(String(shop._id)) || null,
  }));
}


export async function getShopUsage(shopId) {
  if (!mongoose.isValidObjectId(shopId)) {
    throw httpError("Invalid shop ID");
  }

  const [subscription, productCount, customerCount, staffCount] =
    await Promise.all([
      ShopSubscription.findOne({ shopId }).populate("planId").lean(),
      Product.countDocuments({ shopId, isActive: true }),
      Customer.countDocuments({ shopId, isActive: true }),
      Membership.countDocuments({ shopId, isActive: true }),
    ]);

  if (!subscription) {
    return {
      subscription: null,
      usage: {
        products: productCount,
        customers: customerCount,
        staff: staffCount,
      },
      limits: null,
      message: "No subscription has been assigned.",
    };
  }

  const plan = subscription.planId;

  return {
    subscription: {
      status: subscription.status,
      planName: plan.name,
      planCode: plan.code,
      currentPeriodEnd: subscription.currentPeriodEnd,
    },
    usage: {
      products: productCount,
      customers: customerCount,
      staff: staffCount,
    },
    limits: plan.limits,
    features: plan.features,
  };
}