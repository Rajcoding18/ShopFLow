
import api from "./api";
import { unwrapList, unwrapObject } from "./apiHelpers";

function customerPath(shopId) {
  if (!shopId) {
    throw new Error("Please select a shop first.");
  }

  return `/shops/${shopId}/customers`;
}

export async function getCustomers(shopId, params = {}) {
  const response = await api.get(customerPath(shopId), { params });

  return unwrapList(response, ["customers", "items", "data"]);
}

export async function getCustomerById(shopId, customerId) {
  if (!customerId) {
    throw new Error("Customer ID is required.");
  }

  const response = await api.get(
    `${customerPath(shopId)}/${customerId}`
  );

  return unwrapObject(response, ["customer", "item", "data"]);
}

export async function createCustomer(shopId, customerData) {
  const response = await api.post(
    customerPath(shopId),
    customerData
  );

  return unwrapObject(response, ["customer", "item", "data"]);
}

export async function updateCustomer(
  shopId,
  customerId,
  customerData
) {
  if (!customerId) {
    throw new Error("Customer ID is required.");
  }

  const response = await api.patch(
    `${customerPath(shopId)}/${customerId}`,
    customerData
  );

  return unwrapObject(response, ["customer", "item", "data"]);
}

export async function deactivateCustomer(shopId, customerId) {
  if (!customerId) {
    throw new Error("Customer ID is required.");
  }

  const response = await api.patch(
    `${customerPath(shopId)}/${customerId}/deactivate`
  );

  return unwrapObject(response, ["customer", "item", "data"]);
}
