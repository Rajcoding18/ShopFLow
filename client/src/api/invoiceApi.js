
import api from "./api";
import { unwrapList, unwrapObject } from "./apiHelpers";

function getInvoicesPath(shopId) {
  if (!shopId) {
    throw new Error("Please select a shop first.");
  }

  return `/shops/${shopId}/invoices`;
}

export async function getInvoices(shopId, params = {}) {
  const response = await api.get(getInvoicesPath(shopId), { params });

  return unwrapList(response, ["invoices", "items", "data"]);
}

export async function createInvoice(shopId, saleId) {
  if (!saleId) {
    throw new Error("A sale must be selected to generate an invoice.");
  }

  const response = await api.post(
    `${getInvoicesPath(shopId)}/${saleId}`
  );

  return unwrapObject(response, ["invoice", "result", "data"]);
}

export async function getInvoiceBySaleId(shopId, saleId) {
  if (!saleId) {
    throw new Error("A sale must be selected.");
  }

  const response = await api.get(
    `${getInvoicesPath(shopId)}/${saleId}`
  );

  return unwrapObject(response, ["invoice", "result", "data"]);
}

export async function downloadInvoicePdf(shopId, saleId) {
  if (!saleId) {
    throw new Error("A sale must be selected.");
  }

  return api.get(`${getInvoicesPath(shopId)}/${saleId}/pdf`, {
    responseType: "blob",
  });
}
