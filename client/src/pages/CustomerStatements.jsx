
import { useEffect, useMemo, useState } from "react";
import api from "../api/api";
import { useShop } from "../auth/ShopContext";

export default function CustomerStatements() {
  const { shopId } = useShop();

  const [customers, setCustomers] = useState([]);
  const [customerId, setCustomerId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [generated, setGenerated] = useState(false);

  useEffect(() => {
    if (shopId) loadCustomers();
  }, [shopId]);

  async function loadCustomers() {
    try {
      const res = await api.get(`/shops/${shopId}/customers`);
      const data = res.data?.customers ?? res.data?.data ?? res.data;
      setCustomers(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load customers.");
    }
  }

  const customer = customers.find(
    (item) => (item._id || item.id) === customerId
  );

  const money = (value) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(Number(value) || 0);

  const formatDate = (value) => {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? "—"
      : date.toLocaleDateString("en-IN");
  };

  async function generateStatement(event) {
    event.preventDefault();
    setError("");
    setGenerated(false);
    setEntries([]);

    if (!customerId) {
      setError("Please select a customer.");
      return;
    }

    if (startDate && endDate && startDate > endDate) {
      setError("Start date must be before or equal to the end date.");
      return;
    }

    setLoading(true);

    try {
      // Fetch sales and filter them for the selected customer.
      const salesRes = await api.get(`/shops/${shopId}/sales`, {
        params: { customerId },
      });

      const salesData =
        salesRes.data?.sales ?? salesRes.data?.data ?? salesRes.data;

      const allSales = Array.isArray(salesData) ? salesData : [];

      const customerSales = allSales.filter((sale) => {
        const saleCustomer =
          typeof sale.customerId === "object"
            ? sale.customerId?._id
            : sale.customerId;

        // Keep only sales explicitly linked to this customer.
        return saleCustomer === customerId;
      });

      // Fetch the payment history for each sale.
      const paymentResults = await Promise.all(
        customerSales.map(async (sale) => {
          try {
            const saleId = sale._id || sale.id;
            const res = await api.get(
              `/shops/${shopId}/payments/sales/${saleId}/payments`
            );

            const data =
              res.data?.payments ?? res.data?.data ?? res.data;

            return {
              sale,
              payments: Array.isArray(data) ? data : [],
            };
          } catch {
            throw new Error(
              `Could not retrieve payments for sale ${
                sale.saleNumber || sale._id
              }.`
            );
          }
        })
      );

      const transactions = [];

      for (const { sale, payments } of paymentResults) {
        const saleDate = sale.createdAt || sale.saleDate;

        if (saleDate) {
          transactions.push({
            id: `sale-${sale._id || sale.id}`,
            date: saleDate,
            type: "Purchase",
            reference: sale.saleNumber || String(sale._id || sale.id).slice(-8),
            description: "Sale / invoice",
            debit: Number(sale.total ?? sale.totalAmount ?? 0),
            credit: 0,
          });
        }

        for (const payment of payments) {
          transactions.push({
            id: `payment-${payment._id || payment.id}`,
            date: payment.createdAt || payment.paymentDate,
            type: "Payment",
            reference:
              payment.reference ||
              sale.saleNumber ||
              String(sale._id || sale.id).slice(-8),
            description: `Payment received${payment.method ? ` (${payment.method})` : ""}`,
            debit: 0,
            credit: Number(payment.amount || 0),
          });
        }
      }

      transactions.sort(
        (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
      );

      setEntries(transactions);
      setGenerated(true);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Could not generate the customer statement."
      );
    } finally {
      setLoading(false);
    }
  }

  const statement = useMemo(() => {
    const start = startDate ? new Date(`${startDate}T00:00:00`) : null;
    const end = endDate ? new Date(`${endDate}T23:59:59.999`) : null;

    let openingBalance = 0;
    let periodDebit = 0;
    let periodCredit = 0;
    let runningBalance = 0;

    const rows = [];

    for (const entry of entries) {
      const date = new Date(entry.date);

      if (Number.isNaN(date.getTime())) continue;

      const net = entry.debit - entry.credit;

      if (start && date < start) {
        openingBalance += net;
        continue;
      }

      if (end && date > end) continue;

      periodDebit += entry.debit;
      periodCredit += entry.credit;
      runningBalance += net;

      rows.push({
        ...entry,
        balance: openingBalance + runningBalance,
      });
    }

    return {
      rows,
      openingBalance,
      totalPurchases: periodDebit,
      totalPayments: periodCredit,
      closingBalance: openingBalance + runningBalance,
    };
  }, [entries, startDate, endDate]);

  return (
    <div className="space-y-6">
      <div className="statement-no-print">
        <h1 className="text-2xl font-bold text-gray-900">
          Customer Statements
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Generate a customer account statement for a selected period.
        </p>
      </div>

      {error && (
        <div className="statement-no-print rounded-lg bg-red-50 p-3 text-red-700">
          {error}
        </div>
      )}

      <form
        onSubmit={generateStatement}
        className="statement-no-print grid gap-4 rounded-xl border bg-white p-5 sm:grid-cols-2 lg:grid-cols-4"
      >
        <label className="text-sm font-medium">
          Customer
          <select
            required
            value={customerId}
            onChange={(e) => {
              setCustomerId(e.target.value);
              setGenerated(false);
            }}
            className="mt-1 w-full rounded-lg border p-3"
          >
            <option value="">Select customer</option>
            {customers.map((item) => (
              <option key={item._id || item.id} value={item._id || item.id}>
                {item.name} {item.customerCode ? `(${item.customerCode})` : ""}
              </option>
            ))}
          </select>
        </label>

        <label className="text-sm font-medium">
          Start date
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="mt-1 w-full rounded-lg border p-3"
          />
        </label>

        <label className="text-sm font-medium">
          End date
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="mt-1 w-full rounded-lg border p-3"
          />
        </label>

        <div className="flex items-end">
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-blue-600 px-4 py-3 font-medium text-white disabled:opacity-50"
          >
            {loading ? "Generating..." : "Generate statement"}
          </button>
        </div>
      </form>

      {generated && (
        <section className="statement-print-area space-y-5 rounded-xl border bg-white p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold">Customer Account Statement</h2>
              <p className="mt-2 text-sm text-gray-600">
                Customer: <strong>{customer?.name || "Selected customer"}</strong>
              </p>
              <p className="text-sm text-gray-600">
                Customer ID: {customer?.customerCode || "—"}
              </p>
              <p className="text-sm text-gray-600">
                Phone: {customer?.phone || "—"}
              </p>
              <p className="mt-1 text-sm text-gray-600">
                Period: {startDate ? formatDate(startDate) : "All dates"} —{" "}
                {endDate ? formatDate(endDate) : "Today"}
              </p>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="statement-no-print rounded-lg bg-gray-900 px-4 py-2.5 font-medium text-white"
            >
              Print / Save as PDF
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg bg-gray-50 p-4">
              <p className="text-sm text-gray-500">Opening balance</p>
              <p className="mt-1 font-bold">{money(statement.openingBalance)}</p>
            </div>
            <div className="rounded-lg bg-gray-50 p-4">
              <p className="text-sm text-gray-500">Purchases</p>
              <p className="mt-1 font-bold">{money(statement.totalPurchases)}</p>
            </div>
            <div className="rounded-lg bg-gray-50 p-4">
              <p className="text-sm text-gray-500">Payments</p>
              <p className="mt-1 font-bold">{money(statement.totalPayments)}</p>
            </div>
            <div className="rounded-lg bg-gray-50 p-4">
              <p className="text-sm text-gray-500">Closing balance</p>
              <p
                className={`mt-1 font-bold ${
                  statement.closingBalance > 0
                    ? "text-red-600"
                    : "text-green-700"
                }`}
              >
                {money(statement.closingBalance)}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="p-3">Date</th>
                  <th className="p-3">Reference</th>
                  <th className="p-3">Description</th>
                  <th className="p-3 text-right">Debit</th>
                  <th className="p-3 text-right">Credit</th>
                  <th className="p-3 text-right">Balance</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b font-medium">
                  <td className="p-3" colSpan={5}>
                    Opening balance
                  </td>
                  <td className="p-3 text-right">
                    {money(statement.openingBalance)}
                  </td>
                </tr>

                {statement.rows.map((row) => (
                  <tr key={row.id} className="border-b">
                    <td className="p-3 whitespace-nowrap">
                      {formatDate(row.date)}
                    </td>
                    <td className="p-3">{row.reference}</td>
                    <td className="p-3">{row.description}</td>
                    <td className="p-3 text-right">
                      {row.debit ? money(row.debit) : "—"}
                    </td>
                    <td className="p-3 text-right">
                      {row.credit ? money(row.credit) : "—"}
                    </td>
                    <td className="p-3 text-right">
                      {money(row.balance)}
                    </td>
                  </tr>
                ))}

                {statement.rows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-gray-500">
                      No transactions were found for this period.
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot className="bg-gray-50 font-semibold">
                <tr>
                  <td colSpan={3} className="p-3">
                    Period totals
                  </td>
                  <td className="p-3 text-right">
                    {money(statement.totalPurchases)}
                  </td>
                  <td className="p-3 text-right">
                    {money(statement.totalPayments)}
                  </td>
                  <td className="p-3 text-right">
                    {money(statement.closingBalance)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <p className="text-xs text-gray-500">
            This statement lists recorded purchases and payments. Confirm
            balances against the shop's official financial records.
          </p>
        </section>
      )}

      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          .statement-print-area,
          .statement-print-area * {
            visibility: visible;
          }
          .statement-print-area {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            border: 0;
            padding: 0;
          }
          .statement-no-print {
            display: none !important;
          }
          @page {
            size: A4;
            margin: 12mm;
          }
        }
      `}</style>
    </div>
  );
}
