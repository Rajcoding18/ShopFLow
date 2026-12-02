import {
  getDashboardReport,
  getSalesReport,
  getInventoryReport,
  getPaymentReport,
} from "./report.service.js";

import { reportQuerySchema } from "./report.validation.js";

function getFilters(req) {
  const result = reportQuerySchema.safeParse(req.query);

  if (!result.success) {
    const error = new Error("Invalid report date filters");
    error.statusCode = 400;
    error.details = result.error.flatten();
    throw error;
  }

  return result.data;
}

// export async function dashboardReport(req, res, next) {
//   try {
//     const { from, to } = getFilters(req);

//     const report = await getDashboardReport(
//       req.params.shopId,
//       from,
//       to
//     );

//     res.json({ success: true, data: report });
//   } catch (error) {
//     next(error);
//   }
// }

export async function dashboardReport(req, res, next) {
  try {
    const { from, to } = getFilters(req);

    const report = await getDashboardReport(
      req.params.shopId,
      from,
      to
    );

    res.json({ success: true, data: report });
  } catch (error) {
    console.error("Dashboard report error:", error);
    next(error);
  }
}

export async function salesReport(req, res, next) {
  try {
    const { from, to } = getFilters(req);

    const report = await getSalesReport(
      req.params.shopId,
      from,
      to
    );

    res.json({ success: true, data: report });
  } catch (error) {
    next(error);
  }
}

export async function inventoryReport(req, res, next) {
  try {
    const report = await getInventoryReport(req.params.shopId);

    res.json({ success: true, data: report });
  } catch (error) {
    next(error);
  }
}

export async function paymentReport(req, res, next) {
  try {
    const { from, to } = getFilters(req);

    const report = await getPaymentReport(
      req.params.shopId,
      from,
      to
    );

    res.json({ success: true, data: report });
  } catch (error) {
    next(error);
  }
}