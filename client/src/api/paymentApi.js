
import api from "./api";
import { unwrapList, unwrapObject } from "./apiHelpers";

function path(shopId) {
  if (!shopId) throw new Error("Please select a shop first.");
  return `/shops/${shopId}/payments`;
}

export async function getCustomerDues(shopId, params = {}) {
  const response = await api.get(`${path(shopId)}/dues`, { params });
  return unwrapList(response, ["dues", "sales", "items", "data"]);
}

export async function getDuesByCustomer(shopId, customerId) {
  if (!customerId) throw new Error("Select a customer first.");

  const response = await api.get(
    `${path(shopId)}/customers/${customerId}/dues`
  );

  return unwrapList(response, ["dues", "sales", "items", "data"]);
}


export async function recordPayment(
  shopId,
  saleId,
  paymentData,
  idempotencyKey
) {
  if (!saleId) throw new Error("Select a sale first.");
  if (!idempotencyKey) {
    throw new Error("A payment request key is required.");
  }

  const response = await api.post(
    `${path(shopId)}/sales/${saleId}/payments`,
    paymentData,
    {
      headers: {
        "Idempotency-Key": idempotencyKey,
      },
    }
  );

  return unwrapObject(response, ["payment", "result", "data"]);
}

export async function getSalePayments(shopId, saleId) {
  if (!saleId) throw new Error("Select a sale first.");

  const response = await api.get(
    `${path(shopId)}/sales/${saleId}/payments`
  );

  return unwrapObject(response, ["summary", "result", "data"]);
}

export async function updateSaleDueDate(shopId, saleId, dueDateData) {
  if (!saleId) throw new Error("Select a sale first.");

  const response = await api.patch(
    `${path(shopId)}/sales/${saleId}/due-date`,
    dueDateData
  );

  return unwrapObject(response, ["sale", "result", "data"]);
}

export async function getDueDateHistory(shopId, saleId) {
  if (!saleId) throw new Error("Select a sale first.");

  const response = await api.get(
    `${path(shopId)}/sales/${saleId}/due-date-history`
  );

  return unwrapList(response, ["history", "changes", "items", "data"]);
}
