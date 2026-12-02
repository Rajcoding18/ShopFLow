
import api from "./api";
import { unwrapList, unwrapObject } from "./apiHelpers";

function shopProductsPath(shopId) {
  if (!shopId) {
    throw new Error("Please select a shop first.");
  }

  return `/shops/${shopId}/products`;
}

export async function getProducts(shopId, params = {}) {
  const response = await api.get(shopProductsPath(shopId), { params });

  return unwrapList(response, ["products", "items", "data"]);
}

export async function createProduct(shopId, productData) {
  const response = await api.post(
    shopProductsPath(shopId),
    productData
  );

  return unwrapObject(response, ["product", "item", "data"]);
}

export async function updateProduct(shopId, productId, productData) {
  if (!productId) {
    throw new Error("Product ID is required.");
  }

  const response = await api.patch(
    `${shopProductsPath(shopId)}/${productId}`,
    productData
  );

  return unwrapObject(response, ["product", "item", "data"]);
}

export async function getLowStockProducts(shopId) {
  const response = await api.get(
    `${shopProductsPath(shopId)}/low-stock`
  );

  return unwrapList(response, ["products", "items", "data"]);
}

export async function getStockMovements(shopId, params = {}) {
  const response = await api.get(
    `${shopProductsPath(shopId)}/stock-movements`,
    { params }
  );

  return unwrapList(response, [
    "movements",
    "stockMovements",
    "items",
    "data",
  ]);
}
