import {
  listPublicPlans,
  createPlan,
  listAllPlans,
  updatePlan,
  getShopSubscription,
  assignSubscription,
  getShopUsage,
} from "./subscription.service.js";

import {
  createPlanSchema,
  updatePlanSchema,
  assignSubscriptionSchema,
} from "./subscription.validation.js";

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

export async function publicPlans(req, res, next) {
  try {
    const plans = await listPublicPlans();
    res.json({ success: true, data: plans });
  } catch (error) {
    next(error);
  }
}

export async function allPlans(req, res, next) {
  try {
    const plans = await listAllPlans();
    res.json({ success: true, data: plans });
  } catch (error) {
    next(error);
  }
}

export async function addPlan(req, res, next) {
  try {
    const data = validate(createPlanSchema, req.body);
    const plan = await createPlan(data);

    res.status(201).json({ success: true, data: plan });
  } catch (error) {
    next(error);
  }
}

export async function editPlan(req, res, next) {
  try {
    const data = validate(updatePlanSchema, req.body);
    const plan = await updatePlan(req.params.planId, data);

    res.json({ success: true, data: plan });
  } catch (error) {
    next(error);
  }
}

export async function currentSubscription(req, res, next) {
  try {
    const result = await getShopSubscription(req.params.shopId);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

export async function shopUsage(req, res, next) {
  try {
    const result = await getShopUsage(req.params.shopId);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

export async function assignPlan(req, res, next) {
  try {
    const data = validate(assignSubscriptionSchema, req.body);

    const result = await assignSubscription(
      req.params.shopId,
      data,
      req.user.userId || req.user.id || req.user._id
    );

    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}