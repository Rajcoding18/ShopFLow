
import api from "./api";
import { unwrapObject } from "./apiHelpers";

function path(shopId) {
  if (!shopId) throw new Error("Please select a shop first.");
  return `/shops/${shopId}/settings`;
}

export async function getShopSettings(shopId) {
  const response = await api.get(path(shopId));
  return unwrapObject(response, ["settings", "result", "data"]);
}

export async function updateShopSettings(shopId, settingsData) {
  const response = await api.patch(path(shopId), settingsData);
  return unwrapObject(response, ["settings", "result", "data"]);
}
