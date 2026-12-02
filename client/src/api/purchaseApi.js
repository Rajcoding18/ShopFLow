
import api from "./api";
import { unwrapList, unwrapObject } from "./apiHelpers";

function path(shopId) {
  if (!shopId) throw new Error("Please select a shop first.");
  return `/shops/${shopId}/purchases`;
}

export async function getPurchases(shopId, params = {}) {
  const response = await api.get(path(shopId), { params });
  return unwrapList(response, ["purchases", "items", "data"]);
}

export async function getPurchaseById(shopId, purchaseId) {
  if (!purchaseId) throw new Error("Select a purchase first.");

  const response = await api.get(`${path(shopId)}/${purchaseId}`);
  return unwrapObject(response, ["purchase", "result", "data"]);
}

export async function createPurchase(shopId, payload) {
  const response = await api.post(path(shopId), payload);
  return unwrapObject(response, ["purchase", "result", "data"]);
}
