import { useCallback, useEffect, useMemo, useState } from "react";
import { useShop } from "../auth/ShopContext";
import {
  getCustomerDues,
  recordPayment,
  getSalePayments,
  updateSaleDueDate,
  getDueDateHistory,
} from "../api/paymentApi";
import { getErrorMessage, formatDateTime } from "../api/apiHelpers";

const EMPTY_PAYMENT = {
  amount: "",
  method: "cash",
  reference: "",
};

function money(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function getId(value) {
  if (!value) return "";
  if (typeof value === "object") return value._id || value.id || "";
  return String(value);
}

function getCustomerName(row) {
  return (
    row.customer?.name ||
    row.customerName ||
    row.customerId?.name ||
    "Walk-in / Unknown customer"
  );
}

function getSaleNumber(row) {
  return row.saleNumber || row.sale?.saleNumber || row.invoiceNumber || "—";
}

function getOutstanding(row) {
  const value =
    row.outstanding ??
    row.balanceDue ??
    row.remainingAmount ??
    row.dueAmount;

  if (value !== undefined) return Number(value) || 0;

  const total = Number(row.total ?? row.sale?.total ?? 0);
  const paid = Number(row.paidAmount ?? row.totalPaid ?? 0);

  return Math.max(0, total - paid);
}

function getSaleId(row) {
  return getId(row.saleId || row.sale?._id || row._id || row.id);
}

export default function Payments() {
  const { shopId } = useShop();

  const [dues, setDues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [dueFilter, setDueFilter] = useState("all");

  const [selectedSale, setSelectedSale] = useState(null);
  const [paymentForm, setPaymentForm] = useState(EMPTY_PAYMENT);
  const [newDueDate, setNewDueDate] = useState("");
  const [dueDateReason, setDueDateReason] = useState("");

  const [history, setHistory] = useState([]);
  const [dueDateHistory, setDueDateHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [activeTab, setActiveTab] = useState("payments");

  const loadDues = useCallback(async () => {
    if (!shopId) {
      setDues([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const data = await getCustomerDues(shopId);
      setDues(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load customer dues."));
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  useEffect(() => {
    loadDues();
  }, [loadDues]);

  const visibleDues = useMemo(() => {
    const term = search.trim().toLowerCase();

    return dues.filter((row) => {
      const outstanding = getOutstanding(row);
      const dueDate = row.dueDate || row.sale?.dueDate;
      const overdue =
        dueDate &&
        new Date(dueDate).getTime() < Date.now() &&
        outstanding > 0;

      const matchesFilter =
        dueFilter === "all" ||
        (dueFilter === "overdue" && overdue) ||
        (dueFilter === "pending" && !overdue && outstanding > 0);

      const searchable = [
        getCustomerName(row),
        getSaleNumber(row),
        row.customer?.customerCode,
        row.customer?.phone,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return (
        matchesFilter &&
        outstanding > 0 &&
        (!term || searchable.includes(term))
      );
    });
  }, [dues, search, dueFilter]);

  const totalOutstanding = dues.reduce(
    (sum, row) => sum + getOutstanding(row),
    0
  );

  const overdueCount = dues.filter((row) => {
    const dueDate = row.dueDate || row.sale?.dueDate;

    return (
      getOutstanding(row) > 0 &&
      dueDate &&
      new Date(dueDate).getTime() < Date.now()
    );
  }).length;

  async function openSaleHistory(row) {
    const saleId = getSaleId(row);

    if (!saleId) {
      setError("Could not find the sale ID for this record.");
      return;
    }

    setSelectedSale(row);
    setPaymentForm(EMPTY_PAYMENT);
    setNewDueDate(
      row.dueDate || row.sale?.dueDate
        ? new Date(row.dueDate || row.sale.dueDate)
            .toISOString()
            .slice(0, 10)
        : ""
    );
    setDueDateReason("");
    setActiveTab("payments");
    setHistory([]);
    setDueDateHistory([]);
    setHistoryError("");
    setHistoryLoading(true);

    try {
      const [paymentData, dueHistoryData] = await Promise.all([
        getSalePayments(shopId, saleId),
        getDueDateHistory(shopId, saleId),
      ]);

      setHistory(Array.isArray(paymentData) ? paymentData : []);
      setDueDateHistory(
        Array.isArray(dueHistoryData) ? dueHistoryData : []
      );
    } catch (err) {
      setHistoryError(
        getErrorMessage(err, "Unable to load payment history.")
      );
    } finally {
      setHistoryLoading(false);
    }
  }

  async function handleRecordPayment(event) {
    event.preventDefault();

    if (!selectedSale) return;

    const saleId = getSaleId(selectedSale);
    const amount = Number(paymentForm.amount);
    const outstanding = getOutstanding(selectedSale);

    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Payment amount must be greater than zero.");
      return;
    }

    if (amount > outstanding) {
      setError(
        `Payment cannot exceed the displayed outstanding amount of ${money(outstanding)}.`
      );
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      await recordPayment(shopId, saleId, {
        amount,
        method: paymentForm.method,
        reference: paymentForm.reference.trim(),
      });

      setSuccess("Payment recorded successfully.");
      setPaymentForm(EMPTY_PAYMENT);

      await loadDues();
      await openSaleHistory(selectedSale);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to record payment."));
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdateDueDate(event) {
    event.preventDefault();

    if (!selectedSale || !newDueDate) {
      setError("Please choose a due date.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const dueDate = new Date(`${newDueDate}T12:00:00`).toISOString();

      await updateSaleDueDate(
        shopId,
        getSaleId(selectedSale),
        dueDate,
        dueDateReason.trim()
      );

      setSuccess("Due date updated successfully.");
      setDueDateReason("");

      await loadDues();
      await openSaleHistory({
        ...selectedSale,
        dueDate,
        sale: selectedSale.sale
          ? { ...selectedSale.sale, dueDate }
          : selectedSale.sale,
      });
    } catch (err) {
      setError(getErrorMessage(err, "Unable to update due date."));
    } finally {
      setSaving(false);
    }
  }

  function closeDetails() {
    setSelectedSale(null);
    setHistory([]);
    setDueDateHistory([]);
    setHistoryError("");
  }

  if (!shopId) {
    return (
      <main className="p-6">
        <h1 className="text-2xl font-bold">Payments & Dues</h1>
        <p className="mt-2 text-gray-600">Select a shop first.</p>
      </main>
    );
  }

  return (
    <main className="space-y-6 p-4 md:p-6">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Payments & Customer Dues
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Record customer payments and manage outstanding balances.
          </p>
        </div>

        <button
          type="button"
          onClick={loadDues}
          disabled={loading}
          className="rounded-lg border border-gray-300 px-4 py-2 text-sm hover:bg-gray-50 disabled:opacity-60"
        >
          Refresh
        </button>
      </header>

      {error && (
        <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-700">
          {success}
        </div>
      )}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <article className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">Total outstanding</p>
          <p className="mt-2 text-2xl font-bold text-gray-900">
            {loading ? "—" : money(totalOutstanding)}
          </p>
        </article>

        <article className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">Overdue sales</p>
          <p className="mt-2 text-2xl font-bold text-red-600">
            {loading ? "—" : overdueCount}
          </p>
        </article>
      </section>

      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-3 md:flex-row">
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search customer or sale number..."
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm md:max-w-md"
          />

          <select
            value={dueFilter}
            onChange={(event) => setDueFilter(event.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="all">All outstanding</option>
            <option value="pending">Not overdue</option>
            <option value="overdue">Overdue only</option>
          </select>
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-gray-500">
            Loading dues...
          </p>
        ) : visibleDues.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-500">
            No outstanding dues match your filters.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[750px] text-left text-sm">
              <thead className="border-b bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-3 py-3">Sale</th>
                  <th className="px-3 py-3">Customer</th>
                  <th className="px-3 py-3">Outstanding</th>
                  <th className="px-3 py-3">Due date</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y">
                {visibleDues.map((row, index) => {
                  const dueDate = row.dueDate || row.sale?.dueDate;
                  const overdue =
                    dueDate && new Date(dueDate).getTime() < Date.now();

                  return (
                    <tr key={getSaleId(row) || index}>
                      <td className="px-3 py-3 font-medium">
                        {getSaleNumber(row)}
                      </td>
                      <td className="px-3 py-3">
                        {getCustomerName(row)}
                      </td>
                      <td className="px-3 py-3 font-semibold">
                        {money(getOutstanding(row))}
                      </td>
                      <td className="px-3 py-3">
                        {dueDate
                          ? new Date(dueDate).toLocaleDateString("en-IN")
                          : "Not set"}
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`rounded-full px-2 py-1 text-xs ${
                            overdue
                              ? "bg-red-100 text-red-700"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {overdue ? "Overdue" : "Pending"}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => openSaleHistory(row)}
                          className="font-medium text-blue-600 hover:underline"
                        >
                          Manage payment
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedSale && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={closeDetails}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-modal-title"
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white p-5 shadow-xl md:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="payment-modal-title" className="text-xl font-bold">
                  Manage Payment
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  {getSaleNumber(selectedSale)} · {getCustomerName(selectedSale)}
                </p>
                <p className="mt-1 font-semibold">
                  Outstanding: {money(getOutstanding(selectedSale))}
                </p>
              </div>

              <button
                type="button"
                onClick={closeDetails}
                aria-label="Close"
                className="rounded-md px-2 py-1 text-xl hover:bg-gray-100"
              >
                ×
              </button>
            </div>

            <div className="mt-5 flex flex-wrap gap-2 border-b pb-3">
              <button
                type="button"
                onClick={() => setActiveTab("payments")}
                className={`rounded-lg px-3 py-2 text-sm ${
                  activeTab === "payments"
                    ? "bg-blue-600 text-white"
                    : "bg-gray-100 text-gray-700"
                }`}
              >
                Payment history
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("due-date")}
                className={`rounded-lg px-3 py-2 text-sm ${
                  activeTab === "due-date"
                    ? "bg-blue-600 text-white"
                    : "bg-gray-100 text-gray-700"
                }`}
              >
                Change due date
              </button>
            </div>

            {historyError && (
              <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {historyError}
              </p>
            )}

            {activeTab === "payments" && (
              <div className="mt-5 space-y-6">
                <form onSubmit={handleRecordPayment} className="space-y-4 rounded-lg border p-4">
                  <h3 className="font-semibold">Record a payment</h3>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-sm font-medium">
                        Amount (₹) *
                      </label>
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        max={getOutstanding(selectedSale)}
                        value={paymentForm.amount}
                        onChange={(event) =>
                          setPaymentForm((current) => ({
                            ...current,
                            amount: event.target.value,
                          }))
                        }
                        required
                        className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-sm font-medium">
                        Payment method *
                      </label>
                      <select
                        value={paymentForm.method}
                        onChange={(event) =>
                          setPaymentForm((current) => ({
                            ...current,
                            method: event.target.value,
                          }))
                        }
                        className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                      >
                        <option value="cash">Cash</option>
                        <option value="upi">UPI</option>
                        <option value="card">Card</option>
                        <option value="bank_transfer">Bank transfer</option>
                        <option value="cheque">Cheque</option>
                        <option value="other">Other</option>
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-sm font-medium">
                        Reference (optional)
                      </label>
                      <input
                        value={paymentForm.reference}
                        onChange={(event) =>
                          setPaymentForm((current) => ({
                            ...current,
                            reference: event.target.value,
                          }))
                        }
                        maxLength={200}
                        placeholder="UPI transaction ID or note"
                        className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={saving || historyLoading}
                    className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {saving ? "Saving..." : "Record payment"}
                  </button>
                </form>

                <div>
                  <h3 className="font-semibold">Previous payments</h3>

                  {historyLoading ? (
                    <p className="py-4 text-sm text-gray-500">
                      Loading payment history...
                    </p>
                  ) : history.length === 0 ? (
                    <p className="py-4 text-sm text-gray-500">
                      No payment history found.
                    </p>
                  ) : (
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full min-w-[500px] text-left text-sm">
                        <thead className="border-b bg-gray-50">
                          <tr>
                            <th className="px-3 py-2">Amount</th>
                            <th className="px-3 py-2">Method</th>
                            <th className="px-3 py-2">Reference</th>
                            <th className="px-3 py-2">Date</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {history.map((payment, index) => (
                            <tr key={payment._id || payment.id || index}>
                              <td className="px-3 py-2 font-medium">
                                {money(payment.amount)}
                              </td>
                              <td className="px-3 py-2 capitalize">
                                {payment.method || "—"}
                              </td>
                              <td className="px-3 py-2">
                                {payment.reference || "—"}
                              </td>
                              <td className="px-3 py-2">
                                {formatDateTime(
                                  payment.createdAt || payment.date
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === "due-date" && (
              <div className="mt-5 space-y-5">
                <form onSubmit={handleUpdateDueDate} className="space-y-4 rounded-lg border p-4">
                  <h3 className="font-semibold">Update due date</h3>

                  <div>
                    <label className="mb-1 block text-sm font-medium">
                      New due date *
                    </label>
                    <input
                      type="date"
                      value={newDueDate}
                      onChange={(event) => setNewDueDate(event.target.value)}
                      required
                      className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-medium">
                      Reason for change
                    </label>
                    <textarea
                      value={dueDateReason}
                      onChange={(event) => setDueDateReason(event.target.value)}
                      rows={2}
                      maxLength={500}
                      className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                      placeholder="Optional reason"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {saving ? "Saving..." : "Update due date"}
                  </button>
                </form>

                <div>
                  <h3 className="font-semibold">Due-date change history</h3>

                  {historyLoading ? (
                    <p className="py-4 text-sm text-gray-500">
                      Loading due-date history...
                    </p>
                  ) : dueDateHistory.length === 0 ? (
                    <p className="py-4 text-sm text-gray-500">
                      No due-date changes recorded.
                    </p>
                  ) : (
                    <div className="mt-3 space-y-3">
                      {dueDateHistory.map((item, index) => (
                        <article
                          key={item._id || item.id || index}
                          className="rounded-lg border p-3 text-sm"
                        >
                          <p>
                            <span className="text-gray-500">Previous:</span>{" "}
                            {item.previousDueDate
                              ? new Date(item.previousDueDate).toLocaleDateString("en-IN")
                              : "Not set"}
                          </p>
                          <p className="mt-1">
                            <span className="text-gray-500">New:</span>{" "}
                            {item.newDueDate
                              ? new Date(item.newDueDate).toLocaleDateString("en-IN")
                              : item.dueDate
                              ? new Date(item.dueDate).toLocaleDateString("en-IN")
                              : "—"}
                          </p>
                          <p className="mt-1 text-gray-500">
                            {item.reason || "No reason provided"} ·{" "}
                            {formatDateTime(item.createdAt)}
                          </p>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
