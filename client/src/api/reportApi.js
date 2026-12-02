
import api from "./api";
import { unwrapObject } from "./apiHelpers";

function getShopReportsPath(shopId) {
  if (!shopId) {
    throw new Error("Please select a shop first.");
  }

  return `/shops/${shopId}/reports`;
}

async function getReport(shopId, reportName, params = {}) {
  const response = await api.get(
    `${getShopReportsPath(shopId)}/${reportName}`,
    { params }
  );

  return unwrapObject(response, [
    "report",
    "data",
    "result",
    "summary",
  ]);
}

export function getDashboardReport(shopId, params = {}) {
  return getReport(shopId, "dashboard", params);
}

export function getSalesReport(shopId, params = {}) {
  return getReport(shopId, "sales", params);
}

export function getInventoryReport(shopId, params = {}) {
  return getReport(shopId, "inventory", params);
}

export function getPaymentsReport(shopId, params = {}) {
  return getReport(shopId, "payments", params);
}
