
import api from "./api";
import { unwrapList, unwrapObject } from "./apiHelpers";

function path(shopId) {
  if (!shopId) throw new Error("Please select a shop first.");
  return `/shops/${shopId}/suppliers`;
}

export async function getSuppliers(shopId, params = {}) {
  const response = await api.get(path(shopId), { params });
  return unwrapList(response, ["suppliers", "items", "data"]);
}

export async function createSupplier(shopId, payload) {
  const response = await api.post(path(shopId), payload);
  return unwrapObject(response, ["supplier", "result", "data"]);
}

export async function updateSupplier(shopId, supplierId, payload) {
  if (!supplierId) throw new Error("Select a supplier first.");

  const response = await api.patch(
    `${path(shopId)}/${supplierId}`,
    payload
  );

  return unwrapObject(response, ["supplier", "result", "data"]);
}
