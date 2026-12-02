
import api from "./api";
import { unwrapList, unwrapObject } from "./apiHelpers";

function salesPath(shopId) {
  if (!shopId) throw new Error("Please select a shop first.");
  return `/shops/${shopId}/sales`;
}

export async function getSalesReturns(shopId, saleId, params = {}) {
  if (!saleId) throw new Error("Please select a sale.");

  const response = await api.get(
    `${salesPath(shopId)}/${saleId}/returns`,
    { params }
  );

  return unwrapList(response, ["returns", "items", "data"]);
}

export async function createSalesReturn(shopId, saleId, payload) {
  if (!saleId) throw new Error("Please select a sale.");

  const response = await api.post(
    `${salesPath(shopId)}/${saleId}/returns`,
    payload
  );

  return unwrapObject(response, ["return", "salesReturn", "result", "data"]);
}

export async function createRefund(shopId, saleId, payload) {
  if (!saleId) throw new Error("Please select a sale.");

  const idempotencyKey = crypto.randomUUID();

  const response = await api.post(
    `${salesPath(shopId)}/${saleId}/refunds`,
    payload,
    {
      headers: {
        "Idempotency-Key": idempotencyKey,
      },
    }
  );

  return unwrapObject(response, ["refund", "result", "data"]);
}
