import { useCallback, useEffect, useMemo, useState } from "react";
import { useShop } from "../auth/ShopContext";
import { getSales } from "../api/salesApi";
import {
  getSalesReturns,
  createSalesReturn,
  createRefund,
} from "../api/returnsApi";
import { formatCurrency, formatDateTime, getErrorMessage } from "../api/apiHelpers";

const money = (value) =>
  formatCurrency(Number(value || 0), "INR");

const idOf = (value) =>
  typeof value === "string" ? value : String(value?._id ?? value?.id ?? "");

const listOf = (value) => {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.sales)) return value.sales;
  if (Array.isArray(value?.items)) return value.items;
  if (Array.isArray(value?.data)) return value.data;
  return [];
};

export default function ReturnsRefunds() {
  const { shopId } = useShop();

  const [sales, setSales] = useState([]);
  const [selectedSaleId, setSelectedSaleId] = useState("");
  const [returns, setReturns] = useState([]);
  const [items, setItems] = useState([{ productId: "", quantity: "1" }]);
  const [refundAmount, setRefundAmount] = useState("");
  const [refundMethod, setRefundMethod] = useState("cash");
  const [refundReason, setRefundReason] = useState("");
  const [returnId, setReturnId] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selectedSale = useMemo(
    () => sales.find((sale) => idOf(sale) === selectedSaleId),
    [sales, selectedSaleId]
  );

  const loadSales = useCallback(async () => {
    if (!shopId) {
      setSales([]);
      setSelectedSaleId("");
      return;
    }

    try {
      const result = await getSales(shopId);
      const rows = listOf(result);
      setSales(rows);

      setSelectedSaleId((current) =>
        rows.some((sale) => idOf(sale) === current)
          ? current
          : idOf(rows[0])
      );
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load sales."));
    }
  }, [shopId]);

  const loadReturns = useCallback(async () => {
    if (!shopId || !selectedSaleId) {
      setReturns([]);
      return;
    }

    try {
      const result = await getSalesReturns(shopId, selectedSaleId);
      setReturns(listOf(result));
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load return history."));
    }
  }, [shopId, selectedSaleId]);

  useEffect(() => {
    loadSales();
  }, [loadSales]);

  useEffect(() => {
    loadReturns();
  }, [loadReturns]);

  function updateItem(index, field, value) {
    setItems((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item
      )
    );
  }

  async function submitReturn(event) {
    event.preventDefault();
    setError("");
    setNotice("");

    const validItems = items
      .filter((item) => item.productId && Number(item.quantity) > 0)
      .map((item) => ({
        productId: item.productId,
        quantity: Number(item.quantity),
      }));

    if (!selectedSaleId || validItems.length === 0) {
      setError("Select a sale and at least one valid returned item.");
      return;
    }

    setSaving(true);

    try {
      await createSalesReturn(shopId, selectedSaleId, {
        items: validItems,
        reason: refundReason.trim(),
      });

      setItems([{ productId: "", quantity: "1" }]);
      setNotice("Return request recorded.");
      await loadReturns();
      await loadSales();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to record the return."));
    } finally {
      setSaving(false);
    }
  }

  async function submitRefund(event) {
    event.preventDefault();
    setError("");
    setNotice("");

    const amount = Number(refundAmount);

    if (!selectedSaleId || !Number.isFinite(amount) || amount <= 0) {
      setError("Enter a valid refund amount.");
      return;
    }

    setSaving(true);

    try {
      await createRefund(shopId, selectedSaleId, {
        amount,
        method: refundMethod,
        reason: refundReason.trim(),
        ...(returnId ? { returnId } : {}),
      });

      setRefundAmount("");
      setNotice("Refund recorded successfully.");
      await loadReturns();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to record the refund."));
    } finally {
      setSaving(false);
    }
  }

  const saleItems = selectedSale?.items ?? [];

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Returns & Refunds</h1>
        <p className="mt-1 text-sm text-gray-500">
          Record returned products and refunds for completed sales.
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {notice && (
        <div role="status" className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          {notice}
        </div>
      )}

      <section className="rounded-xl border bg-white p-5">
        <label className="block text-sm font-medium text-gray-700">
          Select sale
          <select
            value={selectedSaleId}
            onChange={(event) => {
              setSelectedSaleId(event.target.value);
              setReturnId("");
              setError("");
            }}
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"
          >
            <option value="">Choose a sale</option>
            {sales.map((sale) => (
              <option key={idOf(sale)} value={idOf(sale)}>
                {sale.saleNumber ?? idOf(sale)} — {money(sale.total)}
              </option>
            ))}
          </select>
        </label>

        {selectedSale && (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-lg bg-gray-50 p-3">
              <p className="text-xs text-gray-500">Sale total</p>
              <p className="mt-1 font-semibold">{money(selectedSale.total)}</p>
            </div>
            <div className="rounded-lg bg-gray-50 p-3">
              <p className="text-xs text-gray-500">Sale number</p>
              <p className="mt-1 font-semibold">{selectedSale.saleNumber ?? "—"}</p>
            </div>
            <div className="rounded-lg bg-gray-50 p-3">
              <p className="text-xs text-gray-500">Sale date</p>
              <p className="mt-1 font-semibold">
                {selectedSale.createdAt ? formatDateTime(selectedSale.createdAt) : "—"}
              </p>
            </div>
          </div>
        )}
      </section>

      <section className="rounded-xl border bg-white p-5">
        <h2 className="mb-4 text-lg font-semibold">Record a return</h2>

        {!selectedSaleId ? (
          <p className="text-sm text-gray-500">Select a sale first.</p>
        ) : saleItems.length === 0 ? (
          <p className="text-sm text-gray-500">
            No sale line items were returned by the API.
          </p>
        ) : (
          <form onSubmit={submitReturn} className="space-y-4">
            {items.map((item, index) => (
              <div key={index} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="text-sm font-medium text-gray-700 sm:col-span-2">
                  Product
                  <select
                    value={item.productId}
                    onChange={(event) => updateItem(index, "productId", event.target.value)}
                    required
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"
                  >
                    <option value="">Select product</option>
                    {saleItems.map((line, lineIndex) => {
                      const productId = idOf(line.productId ?? line.product);
                      return (
                        <option key={productId || lineIndex} value={productId}>
                          {line.name ?? line.productName ?? line.product?.name ?? "Product"} — sold: {line.quantity}
                        </option>
                      );
                    })}
                  </select>
                </label>

                <label className="text-sm font-medium text-gray-700">
                  Return quantity
                  <input
                    type="number"
                    min="0.001"
                    step="any"
                    value={item.quantity}
                    onChange={(event) => updateItem(index, "quantity", event.target.value)}
                    required
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"
                  />
                </label>

                {items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setItems((current) => current.filter((_, i) => i !== index))}
                    className="text-left text-sm text-red-600"
                  >
                    Remove item
                  </button>
                )}
              </div>
            ))}

            <button
              type="button"
              onClick={() => setItems((current) => [...current, { productId: "", quantity: "1" }])}
              className="rounded-lg border px-3 py-2 text-sm font-medium"
            >
              Add another product
            </button>

            <label className="block text-sm font-medium text-gray-700">
              Reason
              <textarea
                value={refundReason}
                onChange={(event) => setRefundReason(event.target.value)}
                rows={2}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"
                placeholder="Reason for return or refund"
              />
            </label>

            <button
              disabled={saving}
              className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white disabled:opacity-50"
            >
              {saving ? "Saving..." : "Record return"}
            </button>
          </form>
        )}
      </section>

      <section className="rounded-xl border bg-white p-5">
        <h2 className="mb-4 text-lg font-semibold">Record a refund</h2>

        <form onSubmit={submitRefund} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-gray-700">
            Refund amount (₹)
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={refundAmount}
              onChange={(event) => setRefundAmount(event.target.value)}
              required
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"
            />
          </label>

          <label className="text-sm font-medium text-gray-700">
            Refund method
            <select
              value={refundMethod}
              onChange={(event) => setRefundMethod(event.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"
            >
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="bank_transfer">Bank transfer</option>
              <option value="card">Card</option>
              <option value="other">Other</option>
            </select>
          </label>

          <label className="text-sm font-medium text-gray-700 sm:col-span-2">
            Link to return (optional)
            <select
              value={returnId}
              onChange={(event) => setReturnId(event.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"
            >
              <option value="">No specific return selected</option>
              {returns.map((item) => (
                <option key={idOf(item)} value={idOf(item)}>
                  {item.returnNumber ?? idOf(item)} — {money(item.total ?? item.returnValue)}
                </option>
              ))}
            </select>
          </label>

          <div className="sm:col-span-2">
            <button
              disabled={saving || !selectedSaleId}
              className="rounded-lg bg-amber-600 px-4 py-2 font-semibold text-white disabled:opacity-50"
            >
              {saving ? "Saving..." : "Record refund"}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-xl border bg-white p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Return history</h2>
          <button
            type="button"
            onClick={loadReturns}
            disabled={!selectedSaleId || loading}
            className="rounded border px-3 py-2 text-sm"
          >
            Refresh
          </button>
        </div>

        {returns.length === 0 ? (
          <p className="text-sm text-gray-500">No returns found for this sale.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b bg-gray-50">
                <tr>
                  <th className="px-3 py-3">Return</th>
                  <th className="px-3 py-3">Amount</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {returns.map((item, index) => (
                  <tr key={idOf(item) || index}>
                    <td className="px-3 py-3">{item.returnNumber ?? idOf(item) ?? "—"}</td>
                    <td className="px-3 py-3">{money(item.total ?? item.returnValue ?? item.amount)}</td>
                    <td className="px-3 py-3">{item.status ?? "Recorded"}</td>
                    <td className="px-3 py-3">
                      {item.createdAt ? formatDateTime(item.createdAt) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
