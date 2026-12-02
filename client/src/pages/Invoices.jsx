
import { useCallback, useEffect, useState } from "react";
import { useShop } from "../auth/ShopContext";
import {
  getInvoices,
  createInvoice,
  getInvoiceBySaleId,
  downloadInvoicePdf,
} from "../api/invoiceApi";
import { getSales } from "../api/salesApi";
import {
  formatCurrency,
  formatDateTime,
  getErrorMessage,
} from "../api/apiHelpers";
import {
  getSalePayments,
  recordPayment,
} from "../api/paymentApi";

function asArray(value) {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.items)) return value.items;
  if (Array.isArray(value?.invoices)) return value.invoices;
  if (Array.isArray(value?.sales)) return value.sales;
  if (Array.isArray(value?.data)) return value.data;
  return [];
}

function asObject(value) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value;
  }
  return {};
}

function getId(value) {
  if (!value) return "";
  if (typeof value === "string") return value;
  return String(value._id ?? value.id ?? "");
}

function getSaleId(invoice) {
  return getId(invoice?.saleId ?? invoice?.sale);
}

function getSaleNumber(sale) {
  return sale?.saleNumber ?? sale?.number ?? sale?._id ?? "—";
}

function getInvoiceNumber(invoice) {
  return invoice?.invoiceNumber ?? invoice?.number ?? "—";
}

function money(value) {
  const amount = Number(value ?? 0);
  return formatCurrency(Number.isFinite(amount) ? amount : 0, "INR");
}

function downloadBlob(response, fallbackName) {
  const blob =
    response?.data instanceof Blob
      ? response.data
      : response instanceof Blob
        ? response
        : null;

  if (!blob) {
    throw new Error("The server did not return a PDF file.");
  }

  const disposition = response?.headers?.["content-disposition"] ?? "";
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] || fallbackName;

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
export default function Invoices() {
  const { shopId } = useShop();
  
  const [invoices, setInvoices] = useState([]);
  const [sales, setSales] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [busySaleId, setBusySaleId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [paymentLoading, setPaymentLoading] = useState(false);

  const loadData = useCallback(async () => {
    if (!shopId) {
      setInvoices([]);
      setSales([]);
      setError("Please select a shop to view invoices.");
      return;
    }

    setLoading(true);
    setError("");
    setNotice("");

    try {
      const results = await Promise.allSettled([
        getInvoices(shopId),
        getSales(shopId),
      ]);

      const invoiceResult = results[0];
      const salesResult = results[1];

      if (invoiceResult.status === "fulfilled") { 
        setInvoices(asArray(invoiceResult.value));
      } else {
        setInvoices([]);
      }

      if (salesResult.status === "fulfilled") {
        setSales(asArray(salesResult.value));
      } else {
        setSales([]);
      }

      if (
        invoiceResult.status === "rejected" &&
        salesResult.status === "rejected"
      ) {
        throw invoiceResult.reason;
      }

      if (invoiceResult.status === "rejected") {
        setError(
          `Invoice history could not load: ${getErrorMessage(
            invoiceResult.reason,
            "Request failed."
          )}`
        );
      } else if (salesResult.status === "rejected") {
        setError(
          `Sales history could not load: ${getErrorMessage(
            salesResult.reason,
            "Request failed."
          )}`
        );
      }
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load invoices."));
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const invoiceSaleIds = new Set(
    invoices.map(getSaleId).filter(Boolean)
  );

  const filteredInvoices = invoices.filter((invoice) => {
    const saleId = getSaleId(invoice);
    const sale = sales.find((item) => getId(item) === saleId);

    const text = [
      getInvoiceNumber(invoice),
      getSaleNumber(sale ?? {}),
      invoice?.customerName,
      invoice?.customer?.name,
      invoice?.status,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return text.includes(search.toLowerCase());
  });

  const salesWithoutInvoice = sales.filter(
    (sale) => !invoiceSaleIds.has(getId(sale))
  );

  async function handleCreateInvoice(saleId) {
    setBusySaleId(saleId);
    setError("");
    setNotice("");

    try {
      await createInvoice(shopId, saleId);
      setNotice("Invoice generated successfully.");
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to generate invoice."));
    } finally {
      setBusySaleId("");
    }
  }

  async function handleDownload(saleId) {
    setBusySaleId(saleId);
    setError("");

    try {
      const response = await downloadInvoicePdf(shopId, saleId);
      downloadBlob(response, `invoice-${saleId}.pdf`);
      setNotice("PDF download started.");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to download the invoice PDF."));
    } finally {
      setBusySaleId("");
    }
  }

  async function handleViewDetails(saleId) {
    if (!saleId) return;

    setDetailsLoading(true);
    setSelectedInvoice(null);
    setError("");
    setPaymentAmount("");
    setPaymentMethod("cash");

    try {
      const [invoiceResult, paymentResult] = await Promise.all([
        getInvoiceBySaleId(shopId, saleId),
        getSalePayments(shopId, saleId),
      ]);

      setSelectedInvoice({
        ...asObject(invoiceResult),
        paymentSummary: asObject(paymentResult),
      });
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to load invoice or payment details.")
      );
    } finally {
      setDetailsLoading(false);
    }
  }

  async function handleRecordPayment(event) {
    event.preventDefault();

    if (!selectedInvoice || !shopId) return;

    const saleId = getSaleId(selectedInvoice);
    const amount = Number(paymentAmount);
    const summary = selectedInvoice.paymentSummary ?? {};
    const paymentSale = summary.sale ?? {};

    const total = Number(
      summary.total ??
        paymentSale.total ??
        selectedInvoice.total ??
        selectedInvoice.grandTotal ??
        selectedInvoice.totalAmount ??
        0
    );

    const paid = Number(summary.paidAmount ?? 0);
    const outstanding = Math.max(0, total - paid);

    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter a valid payment amount greater than zero.");
      return;
    }

    if (amount > outstanding) {
      setError(
        `Payment cannot exceed the remaining balance of ${money(outstanding)}.`
      );
      return;
    }

    setPaymentLoading(true);
    setError("");
    setNotice("");

    try {
      const idempotencyKey =
        globalThis.crypto?.randomUUID?.() ??
        `payment-${saleId}-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2)}`;

      await recordPayment(
        shopId,
        saleId,
        {
          amount,
          method: paymentMethod,
        },
        idempotencyKey
      );

      const updatedSummary = await getSalePayments(shopId, saleId);

      setSelectedInvoice((current) =>
        current
          ? {
              ...current,
              paymentSummary: asObject(updatedSummary),
            }
          : current
      );

      setPaymentAmount("");
      setNotice("Payment recorded successfully.");
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to record payment."));
    } finally {
      setPaymentLoading(false);
    }
  }

  function closeDetails() {
    setSelectedInvoice(null);
    setPaymentAmount("");
  }

  // Calculate payment values from the backend summary.
  const paymentSummary = selectedInvoice?.paymentSummary ?? {};
  const paymentSale = paymentSummary.sale ?? {};

  const invoiceTotal = Number(
    paymentSummary.total ??
      paymentSale.total ??
      selectedInvoice?.total ??
      selectedInvoice?.grandTotal ??
      selectedInvoice?.totalAmount ??
      0
  );

  const amountPaid = Number(paymentSummary.paidAmount ?? 0);

  const balance = Math.max(
    0,
    Math.round(
      (invoiceTotal - amountPaid + Number.EPSILON) * 100
    ) / 100
  );

  const paymentStatus =
    balance <= 0 && invoiceTotal > 0
      ? "Paid"
      : amountPaid > 0
        ? "Partial Paid"
        : "Due";

  const paidAt = paymentSale.paidAt;

  const invoiceCustomer =
    selectedInvoice?.customerName ??
    selectedInvoice?.customer?.name ??
    paymentSale?.customerId?.name ??
    "Walk-in customer";

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Invoices</h1>
          <p className="mt-1 text-sm text-gray-500">
            Generate, view and download invoices for your shop.
          </p>
        </div>

        <button
          type="button"
          onClick={loadData}
          disabled={loading || !shopId}
          className="rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700"
        >
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border bg-white p-4">
          <p className="text-sm text-gray-500">Invoices generated</p>
          <p className="mt-2 text-2xl font-bold">{invoices.length}</p>
        </div>

        <div className="rounded-xl border bg-white p-4">
          <p className="text-sm text-gray-500">Sales without invoices</p>
          <p className="mt-2 text-2xl font-bold">
            {salesWithoutInvoice.length}
          </p>
        </div>

        <div className="rounded-xl border bg-white p-4">
          <p className="text-sm text-gray-500">Sales loaded</p>
          <p className="mt-2 text-2xl font-bold">{sales.length}</p>
        </div>
      </div>

      <section className="rounded-xl border bg-white p-5">
        <h2 className="mb-3 text-lg font-semibold">Invoice history</h2>

        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search invoice number, sale or customer..."
          className="mb-4 w-full rounded-lg border border-gray-300 px-3 py-2"
        />

        {loading ? (
          <p className="py-6 text-sm text-gray-500">
            Loading invoice history...
          </p>
        ) : filteredInvoices.length === 0 ? (
          <p className="py-6 text-sm text-gray-500">
            No invoices match your search.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-3 py-3">Invoice number</th>
                  <th className="px-3 py-3">Sale number</th>
                  <th className="px-3 py-3">Customer</th>
                  <th className="px-3 py-3">Amount</th>
                  <th className="px-3 py-3">Created</th>
                  <th className="px-3 py-3">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y">
                {filteredInvoices.map((invoice, index) => {
                  const saleId = getSaleId(invoice);
                  const sale = sales.find(
                    (item) => getId(item) === saleId
                  );

                  const customerName =
                    invoice?.customerName ??
                    invoice?.customer?.name ??
                    sale?.customer?.name ??
                    sale?.customerName ??
                    "Walk-in customer";

                  const amount =
                    invoice?.total ??
                    invoice?.grandTotal ??
                    invoice?.totalAmount ??
                    sale?.total ??
                    0;

                  return (
                    <tr key={getId(invoice) || `${saleId}-${index}`}>
                      <td className="px-3 py-3 font-medium">
                        {getInvoiceNumber(invoice)}
                      </td>
                      <td className="px-3 py-3">
                        {getSaleNumber(sale ?? {})}
                      </td>
                      <td className="px-3 py-3">{customerName}</td>
                      <td className="px-3 py-3">{money(amount)}</td>
                      <td className="px-3 py-3">
                        {invoice?.createdAt
                          ? formatDateTime(invoice.createdAt)
                          : "—"}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => handleViewDetails(saleId)}
                            disabled={!saleId || detailsLoading}
                            className="rounded border px-3 py-1.5 hover:bg-gray-50 disabled:opacity-50"
                          >
                            View
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDownload(saleId)}
                            disabled={!saleId || busySaleId === saleId}
                            className="rounded bg-blue-600 px-3 py-1.5 text-white hover:bg-blue-700 disabled:opacity-50"
                          >
                            {busySaleId === saleId ? "Working..." : "PDF"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-xl border bg-white p-5">
        <h2 className="mb-3 text-lg font-semibold">
          Sales without an invoice
        </h2>

        {salesWithoutInvoice.length === 0 ? (
          <p className="text-sm text-gray-500">
            Every loaded sale already has an invoice, or no sales were found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-3 py-3">Sale number</th>
                  <th className="px-3 py-3">Customer</th>
                  <th className="px-3 py-3">Total</th>
                  <th className="px-3 py-3">Date</th>
                  <th className="px-3 py-3">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y">
                {salesWithoutInvoice.map((sale) => {
                  const saleId = getId(sale);

                  return (
                    <tr key={saleId}>
                      <td className="px-3 py-3 font-medium">
                        {getSaleNumber(sale)}
                      </td>
                      <td className="px-3 py-3">
                        {sale?.customer?.name ??
                          sale?.customerName ??
                          "Walk-in customer"}
                      </td>
                      <td className="px-3 py-3">{money(sale?.total)}</td>
                      <td className="px-3 py-3">
                        {sale?.createdAt
                          ? formatDateTime(sale.createdAt)
                          : "—"}
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => handleCreateInvoice(saleId)}
                          disabled={!saleId || busySaleId === saleId}
                          className="rounded bg-green-600 px-3 py-2 text-white hover:bg-green-700 disabled:opacity-50"
                        >
                          {busySaleId === saleId
                            ? "Generating..."
                            : "Generate invoice"}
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

      {detailsLoading && (
        <div className="rounded-lg border bg-white p-4 text-sm text-gray-600">
          Loading invoice details...
        </div>
      )}

      {selectedInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="invoice-details-title"
            className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="invoice-details-title"
                  className="text-xl font-bold"
                >
                  Invoice details
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  {getInvoiceNumber(selectedInvoice)}
                </p>
              </div>

              <button
                type="button"
                onClick={closeDetails}
                className="rounded border px-3 py-1.5"
              >
                Close
              </button>
            </div>

            <div className="mt-5 space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-gray-500">Customer</span>
                <span className="text-right">{invoiceCustomer}</span>
              </div>

              <div className="flex justify-between gap-4">
                <span className="text-gray-500">Invoice date</span>
                <span className="text-right">
                  {selectedInvoice.createdAt
                    ? formatDateTime(selectedInvoice.createdAt)
                    : selectedInvoice.issueDate
                      ? formatDateTime(selectedInvoice.issueDate)
                      : "—"}
                </span>
              </div>

              <div className="flex justify-between gap-4">
                <span className="text-gray-500">Total</span>
                <span className="font-semibold">{money(invoiceTotal)}</span>
              </div>

              <div className="flex justify-between gap-4">
                <span className="text-gray-500">Amount paid</span>
                <span>{money(amountPaid)}</span>
              </div>

              <div className="flex justify-between gap-4">
                <span className="text-gray-500">Balance</span>
                <span className="font-semibold">{money(balance)}</span>
              </div>

              <div className="flex justify-between gap-4">
                <span className="text-gray-500">Status</span>
                <span className="font-medium">{paymentStatus}</span>
              </div>

              {paymentStatus === "Paid" && paidAt && (
                <div className="flex justify-between gap-4">
                  <span className="text-gray-500">Paid on</span>
                  <span className="text-right">
                    {formatDateTime(paidAt)}
                  </span>
                </div>
              )}

              {paymentStatus !== "Paid" && (
                <form
                  onSubmit={handleRecordPayment}
                  className="space-y-3 rounded-lg border bg-gray-50 p-4"
                >
                  <h3 className="font-semibold">Record Payment</h3>

                  <div>
                    <label
                      htmlFor="paymentAmount"
                      className="mb-1 block text-sm text-gray-600"
                    >
                      Payment amount
                    </label>
                    <input
                      id="paymentAmount"
                      type="number"
                      min="0.01"
                      max={balance}
                      step="0.01"
                      required
                      value={paymentAmount}
                      onChange={(event) =>
                        setPaymentAmount(event.target.value)
                      }
                      placeholder={`Remaining: ${money(balance)}`}
                      className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="paymentMethod"
                      className="mb-1 block text-sm text-gray-600"
                    >
                      Payment method
                    </label>
                    <select
                      id="paymentMethod"
                      value={paymentMethod}
                      onChange={(event) =>
                        setPaymentMethod(event.target.value)
                      }
                      className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2"
                    >
                      <option value="cash">Cash</option>
                      <option value="upi">UPI</option>
                      <option value="card">Card</option>
                      <option value="bank_transfer">Bank transfer</option>
                      <option value="other">Other</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={paymentLoading || balance <= 0}
                    className="w-full rounded-lg bg-green-600 px-4 py-2 font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                  >
                    {paymentLoading
                      ? "Recording payment..."
                      : "Record Payment"}
                  </button>
                </form>
              )}

              {Array.isArray(selectedInvoice.items) && (
                <div className="border-t pt-4">
                  <h3 className="mb-2 font-semibold">Items</h3>
                  <div className="space-y-2">
                    {selectedInvoice.items.map((item, index) => (
                      <div
                        key={item._id ?? item.productId ?? index}
                        className="flex justify-between gap-4"
                      >
                        <span>
                          {item.name ?? item.productName ?? "Product"} ×{" "}
                          {item.quantity ?? 0}
                        </span>
                        <span>
                          {money(
                            item.lineTotal ??
                              item.total ??
                              Number(item.quantity ?? 0) *
                                Number(item.unitPrice ?? item.price ?? 0)
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {getSaleId(selectedInvoice) && (
                <button
                  type="button"
                  onClick={() =>
                    handleDownload(getSaleId(selectedInvoice))
                  }
                  disabled={busySaleId === getSaleId(selectedInvoice)}
                  className="mt-3 w-full rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  Download PDF
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
