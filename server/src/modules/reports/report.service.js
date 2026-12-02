import mongoose from "mongoose";
import Sale from "../sales/sale.model.js";
import Payment from "../sales/payment.model.js";
import Product from "../products/product.model.js";

function getDateRange(from, to) {
  const start = from ? new Date(`${from}T00:00:00.000Z`) : null;
  const end = to ? new Date(`${to}T00:00:00.000Z`) : null;

  if (start && Number.isNaN(start.getTime())) {
    throw Object.assign(new Error("Invalid start date"), {
      statusCode: 400,
    });
  }

  if (end && Number.isNaN(end.getTime())) {
    throw Object.assign(new Error("Invalid end date"), {
      statusCode: 400,
    });
  }

  if (start && end && start > end) {
    throw Object.assign(
      new Error("'from' must be before or equal to 'to'"),
      { statusCode: 400 }
    );
  }

  if (end) {
    end.setUTCDate(end.getUTCDate() + 1);
  }

  return { start, end };
}

function buildDateFilter(from, to) {
  const { start, end } = getDateRange(from, to);
  const filter = {};

  if (start || end) {
    filter.createdAt = {};

    if (start) filter.createdAt.$gte = start;
    if (end) filter.createdAt.$lt = end;
  }

  return filter;
}

function buildSaleFilter(shopId, from, to) {
  return {
    shopId: new mongoose.Types.ObjectId(shopId),
    status: "completed",
    ...buildDateFilter(from, to),
  };
}

export async function getDashboardReport(shopId, from, to) {
  const saleFilter = buildSaleFilter(shopId, from, to);

  const [
    salesSummary,
    paymentSummary,
    productSummary,
    lowStockProducts,
  ] = await Promise.all([
    Sale.aggregate([
      {
        $match: {
          shopId: new mongoose.Types.ObjectId(shopId),
          isActive: true,
        },
      },
      {
        $group: {
          _id: null,
          totalSales: { $sum: "$total" },
          salesCount: { $sum: 1 },
          averageSale: { $avg: "$total" },
        },
      },
    ]),

    Payment.aggregate([
      {
        $match: {
          shopId: new mongoose.Types.ObjectId(shopId),
          ...buildDateFilter(from, to),
        },
      },
      {
        $group: {
          _id: null,
          totalCollected: { $sum: "$amount" },
          paymentCount: { $sum: 1 },
        },
      },
    ]),

    Product.aggregate([
      {
        $match: {
          shopId: new mongoose.Types.ObjectId(shopId),
          isActive: true,
        },
      },
      {
        $group: {
          _id: null,
          totalProducts: { $sum: 1 },
          totalUnitsInStock: { $sum: "$stockQuantity" },
          inventoryCostValue: {
            $sum: {
              $multiply: ["$stockQuantity", "$costPrice"],
            },
          },
          inventorySellingValue: {
            $sum: {
              $multiply: ["$stockQuantity", "$sellingPrice"],
            },
          },
        },
      },
    ]),

    Product.find({
      shopId,
      isActive: true,
      $expr: {
        $lte: ["$stockQuantity", "$lowStockThreshold"],
      },
    })
      .select("name sku stockQuantity lowStockThreshold unit")
      .sort({ stockQuantity: 1 })
      .limit(10)
      .lean(),
  ]);

  const sales = salesSummary[0] || {};
  const payments = paymentSummary[0] || {};
  const inventory = productSummary[0] || {};

  return {
    period: {
      from: from || null,
      to: to || null,
    },
    sales: {
      totalAmount: sales.totalSales || 0,
      count: sales.salesCount || 0,
      averageAmount: sales.averageSale || 0,
    },
    payments: {
      totalCollected: payments.totalCollected || 0,
      count: payments.paymentCount || 0,
    },
    inventory: {
      activeProducts: inventory.totalProducts || 0,
      totalUnitsInStock: inventory.totalUnitsInStock || 0,
      costValue: inventory.inventoryCostValue || 0,
      sellingValue: inventory.inventorySellingValue || 0,
    },
    lowStockProducts,
  };
}

export async function getSalesReport(shopId, from, to) {
  const filter = buildSaleFilter(shopId, from, to);

  const [summary, dailySales, paymentStatus] = await Promise.all([
    Sale.aggregate([
      { $match: filter },
      {
        $group: {
          _id: null,
          totalSales: { $sum: "$total" },
          totalDiscount: { $sum: "$discount" },
          salesCount: { $sum: 1 },
        },
      },
    ]),

    Sale.aggregate([
      { $match: filter },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m-%d",
              date: "$createdAt",
              timezone: "Asia/Kolkata",
            },
          },
          amount: { $sum: "$total" },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),

    Sale.aggregate([
      { $match: filter },
      {
        $group: {
          _id: "$paymentStatus",
          amount: { $sum: "$total" },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  return {
    period: { from: from || null, to: to || null },
    summary: summary[0] || {
      totalSales: 0,
      totalDiscount: 0,
      salesCount: 0,
    },
    dailySales: dailySales.map((item) => ({
      date: item._id,
      amount: item.amount,
      count: item.count,
    })),
    paymentStatus: paymentStatus.map((item) => ({
      status: item._id,
      amount: item.amount,
      count: item.count,
    })),
  };
}

export async function getInventoryReport(shopId) {
  const [summary, lowStockProducts] = await Promise.all([
    Product.aggregate([
      {
        $match: {
          shopId: new mongoose.Types.ObjectId(shopId),
          isActive: true,
        },
      },
      {
        $group: {
          _id: null,
          totalProducts: { $sum: 1 },
          totalUnitsInStock: { $sum: "$stockQuantity" },
          costValue: {
            $sum: {
              $multiply: ["$stockQuantity", "$costPrice"],
            },
          },
          sellingValue: {
            $sum: {
              $multiply: ["$stockQuantity", "$sellingPrice"],
            },
          },
        },
      },
    ]),

    Product.find({
      shopId,
      isActive: true,
      $expr: {
        $lte: ["$stockQuantity", "$lowStockThreshold"],
      },
    })
      .select("name sku stockQuantity lowStockThreshold unit")
      .sort({ stockQuantity: 1 })
      .lean(),
  ]);

  return {
    summary: summary[0] || {
      totalProducts: 0,
      totalUnitsInStock: 0,
      costValue: 0,
      sellingValue: 0,
    },
    lowStockProducts,
  };
}

export async function getPaymentReport(shopId, from, to) {
  const shopObjectId = new mongoose.Types.ObjectId(shopId);

  // Payments received during the selected report period.
  const paymentFilter = {
    shopId: shopObjectId,
    ...buildDateFilter(from, to),
  };

  const [periodSummary, byMethod, sales, allPayments] =
    await Promise.all([
      Payment.aggregate([
        { $match: paymentFilter },
        {
          $group: {
            _id: null,
            totalCollected: { $sum: "$amount" },
            paymentCount: { $sum: 1 },
          },
        },
      ]),

      Payment.aggregate([
        { $match: paymentFilter },
        {
          $group: {
            _id: "$method",
            amount: { $sum: "$amount" },
            count: { $sum: 1 },
          },
        },
        { $sort: { amount: -1 } },
      ]),

      Sale.find({
        shopId: shopObjectId,
        status: "completed",
      })
        .select("total refundedAmount dueDate")
        .lean(),

      // All recorded payments, not only payments in the selected period.
      Payment.aggregate([
        { $match: { shopId: shopObjectId } },
        {
          $group: {
            _id: "$saleId",
            totalPaid: { $sum: "$amount" },
          },
        },
      ]),
    ]);

  const paidBySale = new Map(
    allPayments.map((payment) => [
      String(payment._id),
      Number(payment.totalPaid) || 0,
    ])
  );

  let outstandingDues = 0;
  let overdueAmount = 0;

  const now = new Date();

  for (const sale of sales) {
    const total = Math.max(
      0,
      (Number(sale.total) || 0) -
      (Number(sale.refundedAmount) || 0)
    );

    const paid = paidBySale.get(String(sale._id)) || 0;

    // Never report a negative outstanding balance.
    const balance = Math.max(0, total - paid);

    outstandingDues += balance;

    if (sale.dueDate && new Date(sale.dueDate) < now) {
      overdueAmount += balance;
    }
  }

  const summary = periodSummary[0] || {
    totalCollected: 0,
    paymentCount: 0,
  };

  return {
    period: {
      from: from || null,
      to: to || null,
    },
    summary: {
      totalCollected: summary.totalCollected || 0,
      paymentCount: summary.paymentCount || 0,
      outstandingDues,
      overdueAmount,
    },
    byMethod: byMethod.map((item) => ({
      method: item._id,
      amount: item.amount,
      count: item.count,
    })),
  };
}