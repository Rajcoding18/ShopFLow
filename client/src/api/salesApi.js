
import api from "./api";
import { unwrapList, unwrapObject } from "./apiHelpers";

function shopSalesPath(shopId) {
  if (!shopId) {
    throw new Error("Please select a shop first.");
  }

  return `/shops/${shopId}/sales`;
}

// Get sales history
export async function getSales(shopId, params = {}) {
  const response = await api.get(shopSalesPath(shopId), {
    params,
  });

  return unwrapList(response, ["sales", "items", "data"]);
}

// Get details of one sale
export async function getSaleById(shopId, saleId) {
  if (!saleId) {
    throw new Error("Sale ID is required.");
  }

  const response = await api.get(
    `${shopSalesPath(shopId)}/${saleId}`
  );

  return unwrapObject(response, ["sale", "item", "data"]);
}

// Create a sale with an idempotency key
export async function createSale(shopId, saleData, idempotencyKey) {
  if (!idempotencyKey) {
    throw new Error("An idempotency key is required.");
  }

  const response = await api.post(
    shopSalesPath(shopId),
    saleData,
    {
      headers: {
        "Idempotency-Key": idempotencyKey,
      },
    }
  );

  return unwrapObject(response, ["sale", "result", "data"]);
}
