
import api from "./api";
import { unwrapList, unwrapObject } from "./apiHelpers";

function shopCategoriesPath(shopId) {
  if (!shopId) {
    throw new Error("Please select a shop first.");
  }

  return `/shops/${shopId}/categories`;
}

export async function getCategories(shopId, params = {}) {
  const response = await api.get(
    shopCategoriesPath(shopId),
    { params }
  );

  return unwrapList(response, ["categories", "items", "data"]);
}

export async function createCategory(shopId, categoryData) {
  const response = await api.post(
    shopCategoriesPath(shopId),
    categoryData
  );

  return unwrapObject(response, ["category", "item", "data"]);
}

export async function updateCategory(
  shopId,
  categoryId,
  categoryData
) {
  if (!categoryId) {
    throw new Error("Category ID is required.");
  }

  const response = await api.patch(
    `${shopCategoriesPath(shopId)}/${categoryId}`,
    categoryData
  );

  return unwrapObject(response, ["category", "item", "data"]);
}
