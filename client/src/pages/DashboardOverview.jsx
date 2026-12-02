import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/api";
import { useShop } from "../auth/ShopContext";

function getArray(data) {
  if (Array.isArray(data)) return data;

  for (const key of ["data", "items", "sales", "products", "dues", "results"]) {
    if (Array.isArray(data?.[key])) return data[key];
  }

  return [];
}

function getNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function getSaleTotal(sale) {
  return getNumber(
    sale.total ?? sale.grandTotal ?? sale.amount ?? sale.totalAmount
  );
}

function getSaleDate(sale) {
  const value = sale.createdAt ?? sale.saleDate ?? sale.date;
  if (!value) return null;

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function getOutstanding(item) {
  return getNumber(
    item.balanceDue ??
      item.outstanding ??
      item.outstandingAmount ??
      item.amountDue ??
      item.remainingAmount ??
      item.balance
  );
}

function getDueDate(item) {
  return item.dueDate ?? item.nextDueDate ?? item.paymentDueDate ?? null;
}

function formatCurrency(value, currency = "INR") {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(getNumber(value));
  } catch {
    return `₹${getNumber(value).toFixed(2)}`;
  }
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function isOverdue(item, now = Date.now()) {
  const dueDate = getDueDate(item);

  if (!dueDate) return false;

  const timestamp = new Date(dueDate).getTime();

  return (
    Number.isFinite(timestamp) &&
    timestamp < now &&
    getOutstanding(item) > 0
  );
}

function StatCard({ label, value, note, icon, color }) {
  const colors = {
    indigo: "bg-indigo-50 text-indigo-600",
    emerald: "bg-emerald-50 text-emerald-600",
    amber: "bg-amber-50 text-amber-600",
    rose: "bg-rose-50 text-rose-600",
  };

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500">{label}</p>

          <p className="mt-3 break-words text-2xl font-bold tracking-tight text-slate-900">
            {value}
          </p>

          <p className="mt-2 text-xs leading-5 text-slate-500">{note}</p>
        </div>

        <span
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xl ${
            colors[color] || colors.indigo
          }`}
          aria-hidden="true"
        >
          {icon}
        </span>
      </div>
    </article>
  );
}

function SectionTitle({ title, link, linkText = "View all" }) {
  return (
    <div className="mb-5 flex items-center justify-between gap-3">
      <h2 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
        {title}
      </h2>

      {link && (
        <Link
          to={link}
          className="shrink-0 text-sm font-semibold text-indigo-600 transition hover:text-indigo-800"
        >
          {linkText} →
        </Link>
      )}
    </div>
  );
}

function EmptyState({ title, description }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-5 py-8 text-center">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-white text-xl text-slate-400 shadow-sm">
        ✓
      </div>

      <p className="mt-3 text-sm font-semibold text-slate-700">{title}</p>

      <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-slate-500">
        {description}
      </p>
    </div>
  );
}

export default function DashboardOverview() {
  const { shopId } = useShop();

  const [sales, setSales] = useState([]);
  const [lowStock, setLowStock] = useState([]);
  const [dues, setDues] = useState([]);
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState([]);

  useEffect(() => {
    let cancelled = false;

    if (!shopId) {
      setSales([]);
      setLowStock([]);
      setDues([]);
      setSettings({});
      setErrors([]);
      setLoading(false);

      return undefined;
    }

    async function loadDashboard() {
      setLoading(true);
      setErrors([]);

      const requests = await Promise.allSettled([
        api.get(`/shops/${shopId}/sales`),
        api.get(`/shops/${shopId}/products/low-stock`),
        api.get(`/shops/${shopId}/payments/dues`),
        api.get(`/shops/${shopId}/settings`),
      ]);

      if (cancelled) return;

      const nextErrors = [];

      if (requests[0].status === "fulfilled") {
        setSales(getArray(requests[0].value.data));
      } else {
        setSales([]);
        nextErrors.push("Sales");
      }

      if (requests[1].status === "fulfilled") {
        setLowStock(getArray(requests[1].value.data));
      } else {
        setLowStock([]);
        nextErrors.push("Low-stock inventory");
      }

      if (requests[2].status === "fulfilled") {
        setDues(getArray(requests[2].value.data));
      } else {
        setDues([]);
        nextErrors.push("Customer dues");
      }

      if (requests[3].status === "fulfilled") {
        const response = requests[3].value.data;

        setSettings(
          response?.data ?? response?.settings ?? response ?? {}
        );
      } else {
        setSettings({});
      }

      setErrors(nextErrors);
      setLoading(false);
    }

    loadDashboard();

    return () => {
      cancelled = true;
    };
  }, [shopId]);

  const currency = settings.currency || "INR";

  const metrics = useMemo(() => {
    const now = new Date();

    const todaySales = sales.filter((sale) => {
      const date = getSaleDate(sale);

      return (
        date &&
        date.getFullYear() === now.getFullYear() &&
        date.getMonth() === now.getMonth() &&
        date.getDate() === now.getDate() &&
        sale.status !== "cancelled"
      );
    });

    const outstandingDues = dues.reduce(
      (sum, item) => sum + getOutstanding(item),
      0
    );

    const overdueCount = dues.filter((item) => isOverdue(item)).length;

    return {
      todaySalesAmount: todaySales.reduce(
        (sum, sale) => sum + getSaleTotal(sale),
        0
      ),
      todaySalesCount: todaySales.length,
      outstandingDues,
      overdueCount,
    };
  }, [sales, dues]);

  const recentSales = useMemo(
    () =>
      [...sales]
        .sort(
          (a, b) =>
            (getSaleDate(b)?.getTime() ?? 0) -
            (getSaleDate(a)?.getTime() ?? 0)
        )
        .slice(0, 6),
    [sales]
  );

  const overdueItems = useMemo(
    () =>
      dues
        .filter((item) => isOverdue(item))
        .sort(
          (a, b) =>
            new Date(getDueDate(a)).getTime() -
            new Date(getDueDate(b)).getTime()
        )
        .slice(0, 6),
    [dues]
  );

  const quickActions = [
    {
      label: "Create sale",
      description: "Start a billing transaction",
      to: "/sales",
      icon: "＋",
      color: "bg-indigo-50 text-indigo-700",
    },
    {
      label: "Add product",
      description: "Manage your catalogue",
      to: "/products",
      icon: "▦",
      color: "bg-sky-50 text-sky-700",
    },
    {
      label: "Add customer",
      description: "Save customer details",
      to: "/customers",
      icon: "♙",
      color: "bg-violet-50 text-violet-700",
    },
    {
      label: "Collect payment",
      description: "Review outstanding dues",
      to: "/payments",
      icon: "₹",
      color: "bg-emerald-50 text-emerald-700",
    },
    {
      label: "View invoices",
      description: "Review sales invoices",
      to: "/invoices",
      icon: "▤",
      color: "bg-amber-50 text-amber-700",
    },
    {
      label: "View reports",
      description: "Review business performance",
      to: "/reports",
      icon: "↗",
      color: "bg-rose-50 text-rose-700",
    },
  ];

  if (!shopId) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-12">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-2xl text-indigo-600">
          ▦
        </div>

        <h1 className="mt-5 text-xl font-bold text-slate-900">
          Select a shop
        </h1>

        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
          Choose a shop from the workspace selector to view its sales,
          inventory, and customer payment information.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-7">
      {/* Page heading */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
            Business overview
          </div>

          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Dashboard
          </h1>

          <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">
            Track your daily sales, stock levels, and customer payments
            from one place.
          </p>
        </div>

        <Link
          to="/sales"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus-visible:outline-indigo-600"
        >
          <span className="text-lg leading-none">＋</span>
          New sale
        </Link>
      </section>

      {/* API warnings */}
      {errors.length > 0 && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900"
        >
          <p className="font-semibold">Some information could not be loaded.</p>
          <p className="mt-1">
            Failed sections: {errors.join(", ")}. Check the browser Network
            tab and your backend API responses.
          </p>
        </div>
      )}

      {loading ? (
        <section
          aria-live="polite"
          className="rounded-2xl border border-slate-200 bg-white p-10 text-center"
        >
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-indigo-100 border-t-indigo-600" />
          <p className="mt-4 text-sm font-medium text-slate-600">
            Loading your shop dashboard…
          </p>
        </section>
      ) : (
        <>
          {/* Metric cards */}
          <section
            aria-label="Business metrics"
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            <StatCard
              label="Today's sales"
              value={formatCurrency(metrics.todaySalesAmount, currency)}
              note={`${metrics.todaySalesCount} sale${
                metrics.todaySalesCount === 1 ? "" : "s"
              } recorded today`}
              icon="₹"
              color="indigo"
            />

            <StatCard
              label="Low-stock products"
              value={lowStock.length}
              note="Products needing attention"
              icon="▦"
              color="amber"
            />

            <StatCard
              label="Outstanding dues"
              value={formatCurrency(metrics.outstandingDues, currency)}
              note={`${dues.length} payment record${
                dues.length === 1 ? "" : "s"
              }`}
              icon="◷"
              color="emerald"
            />

            <StatCard
              label="Overdue payments"
              value={metrics.overdueCount}
              note="Payments past their due date"
              icon="!"
              color="rose"
            />
          </section>

          {/* Quick actions */}
          <section>
            <SectionTitle title="Quick actions" />

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {quickActions.map((action) => (
                <Link
                  key={action.to}
                  to={action.to}
                  className="group flex min-w-0 items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md"
                >
                  <span
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-xl font-semibold ${action.color}`}
                    aria-hidden="true"
                  >
                    {action.icon}
                  </span>

                  <span className="min-w-0">
                    <span className="block font-semibold text-slate-900 transition group-hover:text-indigo-700">
                      {action.label}
                    </span>

                    <span className="mt-1 block text-sm leading-5 text-slate-500">
                      {action.description}
                    </span>
                  </span>

                  <span className="ml-auto text-slate-300 transition group-hover:translate-x-1 group-hover:text-indigo-600">
                    →
                  </span>
                </Link>
              ))}
            </div>
          </section>

          {/* Recent sales and inventory */}
          <div className="grid min-w-0 gap-6 xl:grid-cols-2">
            <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <SectionTitle title="Recent sales" link="/sales" />

              {recentSales.length === 0 ? (
                <EmptyState
                  title="No sales yet"
                  description="Your latest sales will appear here once transactions are recorded."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200">
                        <th className="py-3 pr-3">Sale</th>
                        <th className="py-3 pr-3">Date</th>
                        <th className="py-3 pr-3">Status</th>
                        <th className="py-3 text-right">Total</th>
                      </tr>
                    </thead>

                    <tbody>
                      {recentSales.map((sale, index) => (
                        <tr
                          key={
                            sale._id ||
                            sale.id ||
                            sale.saleNumber ||
                            index
                          }
                          className="border-b border-slate-100 last:border-0"
                        >
                          <td className="py-4 pr-3 font-semibold text-slate-800">
                            {sale.saleNumber ||
                              sale.invoiceNumber ||
                              `Sale ${index + 1}`}
                          </td>

                          <td className="py-4 pr-3 whitespace-nowrap text-slate-500">
                            {formatDate(getSaleDate(sale))}
                          </td>

                          <td className="py-4 pr-3">
                            <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium capitalize text-slate-700">
                              {sale.paymentStatus ||
                                sale.status ||
                                "Recorded"}
                            </span>
                          </td>

                          <td className="py-4 text-right font-semibold text-slate-900">
                            {formatCurrency(getSaleTotal(sale), currency)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <SectionTitle title="Low-stock alerts" link="/products" />

              {lowStock.length === 0 ? (
                <EmptyState
                  title="No low-stock alerts"
                  description="No low-stock products were returned by the inventory API."
                />
              ) : (
                <div className="space-y-3">
                  {lowStock.slice(0, 6).map((product, index) => (
                    <div
                      key={product._id || product.id || index}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-3 transition hover:bg-slate-50"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                          ▦
                        </div>

                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-800">
                            {product.name ||
                              product.productName ||
                              "Unnamed product"}
                          </p>

                          <p className="mt-1 truncate text-xs text-slate-500">
                            SKU: {product.sku || "—"}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="font-bold text-amber-700">
                          {getNumber(
                            product.stockQuantity ??
                              product.currentStock ??
                              product.quantity
                          )}{" "}
                          left
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          Minimum{" "}
                          {getNumber(
                            product.lowStockThreshold ?? product.threshold
                          )}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Overdue payments */}
          <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <SectionTitle
              title="Overdue customer payments"
              link="/payments"
              linkText="Manage dues"
            />

            {overdueItems.length === 0 ? (
              <EmptyState
                title="No overdue payments"
                description="There are no overdue payment records in the data returned by your backend."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200">
                      <th className="py-3 pr-3">Customer</th>
                      <th className="py-3 pr-3">Sale</th>
                      <th className="py-3 pr-3">Due date</th>
                      <th className="py-3 text-right">Outstanding</th>
                    </tr>
                  </thead>

                  <tbody>
                    {overdueItems.map((item, index) => (
                      <tr
                        key={item._id || item.saleId || index}
                        className="border-b border-slate-100 last:border-0"
                      >
                        <td className="py-4 pr-3 font-semibold text-slate-800">
                          {item.customerName ||
                            item.customer?.name ||
                            item.name ||
                            "Customer"}
                        </td>

                        <td className="py-4 pr-3 text-slate-600">
                          {item.saleNumber ||
                            item.sale?.saleNumber ||
                            "—"}
                        </td>

                        <td className="py-4 pr-3 whitespace-nowrap text-rose-700">
                          {formatDate(getDueDate(item))}
                        </td>

                        <td className="py-4 text-right font-bold text-slate-900">
                          {formatCurrency(getOutstanding(item), currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
