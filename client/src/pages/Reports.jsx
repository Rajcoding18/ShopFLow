
import { useCallback, useEffect, useState } from "react";
import { useShop } from "../auth/ShopContext";
import {
  getDashboardReport,
  getSalesReport,
  getInventoryReport,
  getPaymentsReport,
} from "../api/reportApi";
import {
  formatCurrency,
  getErrorMessage,
} from "../api/apiHelpers";

function todayString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function firstDayOfMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(
    now.getMonth() + 1
  ).padStart(2, "0")}-01`;
}

function asObject(value) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value;
  }

  return {};
}

function asArray(value) {
  if (Array.isArray(value)) return value;

  if (Array.isArray(value?.items)) return value.items;
  if (Array.isArray(value?.sales)) return value.sales;
  if (Array.isArray(value?.payments)) return value.payments;
  if (Array.isArray(value?.products)) return value.products;
  if (Array.isArray(value?.data)) return value.data;

  return [];
}

function firstValue(objects, keys, fallback = 0) {
  for (const object of objects) {
    if (!object || typeof object !== "object") continue;

    for (const key of keys) {
      const value = object[key];

      if (value !== undefined && value !== null && value !== "") {
        return value;
      }
    }
  }

  return fallback;
}

function money(value) {
  const amount = Number(value);

  return formatCurrency(
    Number.isFinite(amount) ? amount : 0,
    "INR"
  );
}

function StatCard({ title, value, description }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-gray-500">{title}</p>
      <p className="mt-2 break-words text-2xl font-bold text-gray-900">
        {value}
      </p>
      {description && (
        <p className="mt-2 text-xs text-gray-500">{description}</p>
      )}
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <h2 className="mb-4 text-lg font-semibold text-gray-900">
        {title}
      </h2>
      {children}
    </section>
  );
}

function DataRow({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-gray-100 py-3 last:border-b-0">
      <span className="text-sm text-gray-600">{label}</span>
      <span className="break-words text-right text-sm font-semibold text-gray-900">
        {value}
      </span>
    </div>
  );
}

export default function Reports() {
  const { shopId } = useShop();

  const [fromDate, setFromDate] = useState(firstDayOfMonth);
  const [toDate, setToDate] = useState(todayString);

  const [dashboard, setDashboard] = useState({});
  const [sales, setSales] = useState({});
  const [inventory, setInventory] = useState({});
  const [payments, setPayments] = useState({});

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  const loadReports = useCallback(async () => {
    if (!shopId) {
      setDashboard({});
      setSales({});
      setInventory({});
      setPayments({});
      setLoaded(false);
      setError("Please select a shop to view its reports.");
      return;
    }

    if (fromDate && toDate && fromDate > toDate) {
      setError("The start date cannot be after the end date.");
      return;
    }

    setLoading(true);
    setError("");

    const params = {};

    if (fromDate) params.from = fromDate;
    if (toDate) params.to = toDate;

    try {
      const results = await Promise.allSettled([
        getDashboardReport(shopId, params),
        getSalesReport(shopId, params),
        getInventoryReport(shopId, params),
        getPaymentsReport(shopId, params),
      ]);

      const names = [
        "Dashboard",
        "Sales",
        "Inventory",
        "Payments",
      ];

      const failures = results
        .map((result, index) => ({
          result,
          name: names[index],
        }))
        .filter(({ result }) => result.status === "rejected");

      const valueAt = (index) =>
        results[index].status === "fulfilled"
          ? asObject(results[index].value)
          : {};

      setDashboard(valueAt(0));
      setSales(valueAt(1));
      setInventory(valueAt(2));
      setPayments(valueAt(3));
      setLoaded(true);

      if (failures.length > 0) {
        setError(
          `${failures.map((item) => item.name).join(", ")} report(s) could not load. Other available reports are shown.`
        );
      }
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load reports."));
    } finally {
      setLoading(false);
    }
  }, [shopId, fromDate, toDate]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const dashboardData = asObject(dashboard.summary);
  const salesData = asObject(sales.summary);
  const inventoryData = asObject(inventory.summary);
  const paymentData = asObject(payments.summary);

  const salesTotal = firstValue(
    [salesData, sales, dashboardData, dashboard],
    ["totalSales", "salesTotal", "totalRevenue", "revenue"],
    0
  );

  const salesCount = firstValue(
    [salesData, sales, dashboardData, dashboard],
    ["totalOrders", "totalTransactions", "salesCount", "totalSalesCount"],
    0
  );

  const inventoryValue = firstValue(
    [inventoryData, inventory, dashboard.inventory, dashboard],
    [
      "inventoryValue",
      "totalInventoryValue",
      "stockValue",
      "totalValue",
      "costValue",
      "sellingValue",
    ],
    0
  );

  const lowStockCount = firstValue(
    [inventoryData, inventory, dashboardData, dashboard],
    ["lowStockCount", "lowStockProducts", "lowStock"],
    0
  );

  const paymentReceived = firstValue(
    [paymentData, payments, dashboard.payments, dashboard],
    [
      "totalCollected",
      "totalPayments",
      "totalReceived",
      "amountReceived",
      "totalCollected",
    ],
    0
  );

  const outstandingDues = firstValue(
    [paymentData, payments, dashboard.payments, dashboard],
    ["outstandingDues", "totalDues", "outstanding", "totalOutstanding"],
    0
  );

  const overdueDues = firstValue(
    [paymentData, payments, dashboard.payments, dashboard],
    ["overdueAmount", "overdueDues", "totalOverdue"],
    0
  );

  const salesRows = asArray(sales.sales ?? sales.items ?? sales.data);
  const inventoryRows = asArray(
    inventory.products ?? inventory.items ?? inventory.data
  );
  const paymentRows = asArray(
    payments.payments ?? payments.items ?? payments.data
  );

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Reports & Analytics
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Review your shop's sales, stock and payment performance.
          </p>
        </div>

        <button
          type="button"
          onClick={loadReports}
          disabled={loading || !shopId}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Refreshing..." : "Refresh reports"}
        </button>
      </div>

      <Section title="Report date range">
        <form
          className="grid grid-cols-1 gap-4 sm:grid-cols-3"
          onSubmit={(event) => {
            event.preventDefault();
            loadReports();
          }}
        >
          <label className="text-sm font-medium text-gray-700">
            From date
            <input
              type="date"
              value={fromDate}
              max={toDate || undefined}
              onChange={(event) => setFromDate(event.target.value)}
              className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2"
            />
          </label>

          <label className="text-sm font-medium text-gray-700">
            To date
            <input
              type="date"
              value={toDate}
              min={fromDate || undefined}
              max={todayString()}
              onChange={(event) => setToDate(event.target.value)}
              className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2"
            />
          </label>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={loading || !shopId}
              className="w-full rounded-lg border border-gray-300 px-4 py-2 font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              Apply dates
            </button>
          </div>
        </form>
      </Section>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"
        >
          {error}
        </div>
      )}

      {loading && !loaded && (
        <p className="text-sm text-gray-500">Loading reports...</p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          title="Sales total"
          value={money(salesTotal)}
          description="For the selected report period"
        />
        <StatCard
          title="Sales count"
          value={Number(salesCount).toLocaleString("en-IN")}
          description="Transactions reported by the backend"
        />
        <StatCard
          title="Payments received"
          value={money(paymentReceived)}
          description="Payments reported by the backend"
        />
        <StatCard
          title="Outstanding dues"
          value={money(outstandingDues)}
          description="Unpaid customer balances"
        />
        <StatCard
          title="Overdue amount"
          value={money(overdueDues)}
          description="Reported overdue balances"
        />
        <StatCard
          title="Inventory value"
          value={money(inventoryValue)}
          description={`Low-stock count: ${Number(lowStockCount || 0).toLocaleString("en-IN")}`}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Section title="Sales summary">
          <DataRow label="Total sales" value={money(salesTotal)} />
          <DataRow label="Number of sales" value={salesCount} />
          <DataRow
            label="Report period"
            value={`${fromDate || "All dates"} to ${toDate || "Today"}`}
          />
          {salesRows.length > 0 && (
            <p className="mt-3 text-xs text-gray-500">
              The backend also returned {salesRows.length} sales row(s).
            </p>
          )}
        </Section>

        <Section title="Payment summary">
          <DataRow label="Payments received" value={money(paymentReceived)} />
          <DataRow label="Outstanding dues" value={money(outstandingDues)} />
          <DataRow label="Overdue amount" value={money(overdueDues)} />
          {paymentRows.length > 0 && (
            <p className="mt-3 text-xs text-gray-500">
              The backend also returned {paymentRows.length} payment row(s).
            </p>
          )}
        </Section>

        <Section title="Inventory summary">
          <DataRow label="Inventory value" value={money(inventoryValue)} />
          <DataRow
            label="Low-stock products"
            value={Number(lowStockCount || 0).toLocaleString("en-IN")}
          />
          {inventoryRows.length > 0 && (
            <p className="mt-3 text-xs text-gray-500">
              The backend also returned {inventoryRows.length} inventory row(s).
            </p>
          )}
        </Section>

        <Section title="Dashboard data">
          {Object.keys(dashboardData).length === 0 &&
            Object.keys(dashboard).length === 0 ? (
            <p className="text-sm text-gray-500">
              No dashboard summary was returned.
            </p>
          ) : (
            Object.entries(dashboardData).length > 0
              ? Object.entries(dashboardData).map(([key, value]) => (
                <DataRow
                  key={key}
                  label={key.replace(/([A-Z])/g, " $1")}
                  value={
                    typeof value === "number" &&
                      /sales|revenue|payment|amount|dues|value/i.test(key)
                      ? money(value)
                      : String(value ?? "—")
                  }
                />
              ))
              : <p className="text-sm text-gray-500">
                Dashboard data loaded. Summary fields depend on the backend response.
              </p>
          )}
        </Section>
      </div>

      {loaded && !loading && !error && (
        <p className="text-xs text-gray-500">
          Reports loaded. Financial totals and balances are supplied by the backend.
        </p>
      )}
    </div>
  );
}
