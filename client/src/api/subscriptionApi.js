
import api from "./api";
import { unwrapList, unwrapObject } from "./apiHelpers";

export async function getSubscriptionPlans(params = {}) {
  const response = await api.get("/subscriptions/plans", { params });
  return unwrapList(response, ["plans", "items", "data"]);
}

export async function getShopSubscription(shopId) {
  if (!shopId) throw new Error("Please select a shop first.");

  const response = await api.get(`/shops/${shopId}/subscription`);
  return unwrapObject(response, ["subscription", "result", "data"]);
}

export async function getSubscriptionUsage(shopId) {
  if (!shopId) throw new Error("Please select a shop first.");

  const response = await api.get(`/shops/${shopId}/subscription/usage`);
  return unwrapObject(response, ["usage", "result", "data"]);
}
