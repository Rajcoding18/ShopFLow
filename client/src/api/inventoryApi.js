
import api from "./api";
import { unwrapList, unwrapObject } from "./apiHelpers";

function productsPath(shopId) {
  if (!shopId) throw new Error("Please select a shop first.");
  return `/shops/${shopId}/products`;
}

export async function getInventoryProducts(shopId, params = {}) {
  const response = await api.get(productsPath(shopId), { params });
  return unwrapList(response, ["products", "items", "data"]);
}

export async function getLowStockProducts(shopId, params = {}) {
  const response = await api.get(
    `${productsPath(shopId)}/low-stock`,
    { params }
  );

  return unwrapList(response, ["products", "items", "data"]);
}

export async function getStockMovements(shopId, params = {}) {
  const response = await api.get(
    `${productsPath(shopId)}/stock-movements`,
    { params }
  );

  return unwrapList(response, ["movements", "items", "data"]);
}

export async function createStockMovement(shopId, productId, payload) {
  if (!productId) throw new Error("Select a product first.");

  const response = await api.post(
    `${productsPath(shopId)}/${productId}/stock-movements`,
    payload
  );

  return unwrapObject(response, ["movement", "result", "data"]);
}
