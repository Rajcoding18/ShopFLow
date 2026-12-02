import ShopSubscription from "../modules/subscriptions/subscription.model.js";

export function requireFeature(featureName) {
  return async function (req, res, next) {
    try {
      const shopId = req.params.shopId;

      if (!shopId) {
        return res.status(400).json({
          success: false,
          message: "Shop ID is required.",
        });
      }

      const subscription = await ShopSubscription.findOne({ shopId })
        .populate("planId");

      if (!subscription) {
        return res.status(403).json({
          success: false,
          message: "This shop does not have a subscription plan.",
        });
      }

      if (!["active", "trialing"].includes(subscription.status)) {
        return res.status(403).json({
          success: false,
          message: "The shop subscription is not active.",
        });
      }

      const now = new Date();

      if (
        subscription.status === "trialing" &&
        subscription.trialEndsAt &&
        subscription.trialEndsAt < now
      ) {
        return res.status(403).json({
          success: false,
          message: "The shop's free trial has expired.",
        });
      }

      if (
        subscription.currentPeriodEnd &&
        subscription.currentPeriodEnd < now
      ) {
        return res.status(403).json({
          success: false,
          message: "The shop subscription period has expired.",
        });
      }

      if (!subscription.planId?.isActive) {
        return res.status(403).json({
          success: false,
          message: "This subscription plan is no longer active.",
        });
      }

      if (!subscription.planId.features?.includes(featureName)) {
        return res.status(403).json({
          success: false,
          message: `Your plan does not include the "${featureName}" feature.`,
        });
      }

      req.shopSubscription = subscription;
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

export default requireFeature;
