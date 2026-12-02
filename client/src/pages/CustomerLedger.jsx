
import { useCallback, useEffect, useMemo, useState } from "react";
import { useShop } from "../auth/ShopContext";
import { getCustomers } from "../api/customerApi";
import { getSales } from "../api/salesApi";
import {
  getDuesByCustomer,
  getSalePayments,
} from "../api/paymentApi";
import { getErrorMessage, formatDateTime } from "../api/apiHelpers";

function money(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function idOf(value) {
  if (!value) return "";
  if (typeof value === "object") return value._id || value.id || "";
  return String(value);
}

function saleIdOf(sale) {
  return idOf(sale.saleId || sale.sale?._id || sale._id || sale.id);
}

function saleTotal(sale) {
  return Number(sale.total ?? sale.sale?.total ?? 0);
}

function salePaid(sale) {
  return Number(
    sale.totalPaid ??
      sale.paidAmount ??
      sale.amountPaid ??
      sale.sale?.paidAmount ??
      0
  );
}

function saleOutstanding(sale) {
  const provided =
    sale.outstanding ??
    sale.balanceDue ??
    sale.remainingAmount ??
    sale.dueAmount;

  if (provided !== undefined) return Math.max(0, Number(provided) || 0);

  return Math.max(0, saleTotal(sale) - salePaid(sale));
}

export default function CustomerLedger() {
  const { shopId } = useShop();

  const [customers, setCustomers] = useState([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [sales, setSales] = useState([]);
  const [dues, setDues] = useState([]);
  const [paymentsBySale, setPaymentsBySale] = useState({});
  const [loadingCustomers, setLoadingCustomers] = useState(true);
  const [loadingLedger, setLoadingLedger] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const selectedCustomer = customers.find(
    (customer) =>
      String(customer._id || customer.id) === String(selectedCustomerId)
  );

  const loadCustomers = useCallback(async () => {
    if (!shopId) {
      setCustomers([]);
      setSelectedCustomerId("");
      setLoadingCustomers(false);
      return;
    }

    setLoadingCustomers(true);
    setError("");

    try {
      const data = await getCustomers(shopId);
      const customerList = Array.isArray(data) ? data : [];

      setCustomers(customerList);

      setSelectedCustomerId((current) => {
        if (
          current &&
          customerList.some(
            (customer) =>
              String(customer._id || customer.id) === String(current)
          )
        ) {
          return current;
        }

        return String(
          customerList[0]?._id || customerList[0]?.id || ""
        );
      });
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load customers."));
    } finally {
      setLoadingCustomers(false);
    }
  }, [shopId]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const loadLedger = useCallback(async () => {
    if (!shopId || !selectedCustomerId) {
      setSales([]);
      setDues([]);
      setPaymentsBySale({});
      setLoadingLedger(false);
      return;
    }

    setLoadingLedger(true);
    setError("");

    try {
      const [salesResult, duesResult] = await Promise.all([
        getSales(shopId, { customerId: selectedCustomerId }),
        getDuesByCustomer(shopId, selectedCustomerId),
      ]);

      const customerSales = Array.isArray(salesResult)
        ? salesResult
        : [];
      const customerDues = Array.isArray(duesResult)
        ? duesResult
        : [];

      setSales(customerSales);
      setDues(customerDues);

      const paymentEntries = await Promise.all(
        customerSales.map(async (sale) => {
          const saleId = saleIdOf(sale);

          if (!saleId) return [saleId, []];

          try {
            const result = await getSalePayments(shopId, saleId);
            return [saleId, Array.isArray(result) ? result : []];
          } catch {
            // Keep the ledger visible even if one sale's history fails.
            return [saleId, []];
          }
        })
      );

      setPaymentsBySale(Object.fromEntries(paymentEntries));
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load customer ledger."));
    } finally {
      setLoadingLedger(false);
    }
  }, [shopId, selectedCustomerId]);

  useEffect(() => {
    loadLedger();
  }, [loadLedger]);

  const outstanding = dues.reduce(
    (sum, item) => sum + saleOutstanding(item),
    0
  );

  const totalSales = sales.reduce(
    (sum, sale) => sum + saleTotal(sale),
    0
  );

  const allPayments = useMemo(() => {
    return Object.entries(paymentsBySale).flatMap(([saleId, items]) =>
      items.map((payment) => ({
        ...payment,
        linkedSaleId: saleId,
      }))
    );
  }, [paymentsBySale]);

  const totalRecordedPayments = allPayments.reduce(
    (sum, payment) => sum + (Number(payment.amount) || 0),
    0
  );

  const visibleSales = useMemo(() => {
    const term = search.trim().toLowerCase();

    return sales.filter((sale) => {
      const text = [
        sale.saleNumber,
        sale.invoiceNumber,
        sale.status,
        sale.paymentStatus,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return !term || text.includes(term);
    });
  }, [sales, search]);

  if (!shopId) {
    return (
      <main className="p-6">
        <h1 className="text-2xl font-bold">Customer Ledger</h1>
        <p className="mt-2 text-gray-600">Select a shop first.</p>
      </main>
    );
  }

  return (
    <main className="space-y-6 p-4 md:p-6">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Customer Ledger
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Review sales, payments, and outstanding dues for a customer.
          </p>
        </div>

        <button
          type="button"
          onClick={loadLedger}
          disabled={loadingLedger || !selectedCustomerId}
          className="rounded-lg border border-gray-300 px-4 py-2 text-sm hover:bg-gray-50 disabled:opacity-60"
        >
          Refresh ledger
        </button>
      </header>

      {error && (
        <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <label className="mb-2 block text-sm font-medium text-gray-700">
          Select customer
        </label>

        <select
          value={selectedCustomerId}
          onChange={(event) => setSelectedCustomerId(event.target.value)}
          disabled={loadingCustomers || customers.length === 0}
          className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm md:max-w-lg"
        >
          <option value="">
            {loadingCustomers ? "Loading customers..." : "Select a customer"}
          </option>

          {customers.map((customer) => (
            <option
              key={customer._id || customer.id}
              value={customer._id || customer.id}
            >
              {customer.customerCode
                ? `${customer.customerCode} — `
                : ""}
              {customer.name}
              {customer.phone ? ` (${customer.phone})` : ""}
            </option>
          ))}
        </select>

        {selectedCustomer && (
          <div className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
            <div>
              <p className="text-gray-500">Customer code</p>
              <p className="mt-1 font-medium">
                {selectedCustomer.customerCode || "—"}
              </p>
            </div>
            <div>
              <p className="text-gray-500">Phone</p>
              <p className="mt-1 font-medium">
                {selectedCustomer.phone || "—"}
              </p>
            </div>
            <div>
              <p className="text-gray-500">Address</p>
              <p className="mt-1 font-medium">
                {selectedCustomer.address || "—"}
              </p>
            </div>
          </div>
        )}
      </section>

      {!loadingCustomers && customers.length === 0 && (
        <p className="rounded-lg border border-gray-200 bg-white p-5 text-sm text-gray-500">
          No customers found. Add a customer first.
        </p>
      )}

      {selectedCustomerId && (
        <>
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "Total sales", value: money(totalSales) },
              {
                label: "Recorded payments",
                value: money(totalRecordedPayments),
              },
              { label: "Outstanding dues", value: money(outstanding) },
              { label: "Sales count", value: sales.length },
            ].map((item) => (
              <article
                key={item.label}
                className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
              >
                <p className="text-sm text-gray-500">{item.label}</p>
                <p className="mt-2 text-xl font-bold text-gray-900">
                  {loadingLedger ? "—" : item.value}
                </p>
              </article>
            ))}
          </section>

          <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <h2 className="text-lg font-semibold">Sales ledger</h2>

              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search sale or invoice..."
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </div>

            {loadingLedger ? (
              <p className="py-8 text-center text-sm text-gray-500">
                Loading customer ledger...
              </p>
            ) : visibleSales.length === 0 ? (
              <p className="py-8 text-center text-sm text-gray-500">
                No sales found for this customer.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[750px] text-left text-sm">
                  <thead className="border-b bg-gray-50 text-gray-600">
                    <tr>
                      <th className="px-3 py-3">Sale number</th>
                      <th className="px-3 py-3">Date</th>
                      <th className="px-3 py-3">Sale total</th>
                      <th className="px-3 py-3">Payment status</th>
                      <th className="px-3 py-3">Due date</th>
                      <th className="px-3 py-3">Outstanding</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {visibleSales.map((sale) => {
                      const due = dues.find(
                        (item) => saleIdOf(item) === saleIdOf(sale)
                      );

                      return (
                        <tr key={saleIdOf(sale)}>
                          <td className="px-3 py-3 font-medium">
                            {sale.saleNumber || sale.invoiceNumber || "—"}
                          </td>
                          <td className="px-3 py-3">
                            {formatDateTime(sale.createdAt || sale.date)}
                          </td>
                          <td className="px-3 py-3">
                            {money(saleTotal(sale))}
                          </td>
                          <td className="px-3 py-3 capitalize">
                            {sale.paymentStatus || sale.status || "—"}
                          </td>
                          <td className="px-3 py-3">
                            {sale.dueDate
                              ? new Date(sale.dueDate).toLocaleDateString("en-IN")
                              : "—"}
                          </td>
                          <td className="px-3 py-3 font-medium">
                            {money(due ? saleOutstanding(due) : saleOutstanding(sale))}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold">Payment transactions</h2>

            {loadingLedger ? (
              <p className="py-6 text-sm text-gray-500">
                Loading payment transactions...
              </p>
            ) : allPayments.length === 0 ? (
              <p className="py-6 text-sm text-gray-500">
                No payment transactions found for this customer's sales.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[650px] text-left text-sm">
                  <thead className="border-b bg-gray-50 text-gray-600">
                    <tr>
                      <th className="px-3 py-3">Sale ID</th>
                      <th className="px-3 py-3">Payment date</th>
                      <th className="px-3 py-3">Method</th>
                      <th className="px-3 py-3">Reference</th>
                      <th className="px-3 py-3">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {allPayments.map((payment, index) => (
                      <tr key={payment._id || payment.id || index}>
                        <td className="px-3 py-3">
                          {sales.find(
                            (sale) => saleIdOf(sale) === payment.linkedSaleId
                          )?.saleNumber || payment.linkedSaleId}
                        </td>
                        <td className="px-3 py-3">
                          {formatDateTime(payment.createdAt || payment.date)}
                        </td>
                        <td className="px-3 py-3 capitalize">
                          {payment.method || "—"}
                        </td>
                        <td className="px-3 py-3">
                          {payment.reference || "—"}
                        </td>
                        <td className="px-3 py-3 font-medium">
                          {money(payment.amount)}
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
    </main>
  );
}
