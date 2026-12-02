
import { useCallback, useEffect, useState } from "react";
import { useShop } from "../auth/ShopContext";
import {
  createStockMovement,
  getInventoryProducts,
  getStockMovements,
} from "../api/inventoryApi";
import { getErrorMessage, formatDateTime } from "../api/apiHelpers";

const INITIAL_FORM = {
  productId: "",
  type: "receipt",
  quantity: "",
  reason: "",
};

export default function StockAdjustment() {
  const { shopId } = useShop();

  const [products, setProducts] = useState([]);
  const [movements, setMovements] = useState([]);
  const [form, setForm] = useState(INITIAL_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadData = useCallback(async () => {
    if (!shopId) {
      setProducts([]);
      setMovements([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [productData, movementData] = await Promise.all([
        getInventoryProducts(shopId),
        getStockMovements(shopId),
      ]);

      setProducts(Array.isArray(productData) ? productData : []);
      setMovements(Array.isArray(movementData) ? movementData : []);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load stock data."));
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedProduct = products.find(
    (product) =>
      String(product._id || product.id) === String(form.productId)
  );

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setSuccess("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!form.productId) {
      setError("Please select a product.");
      return;
    }

    const amount = Number(form.quantity);

    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Quantity must be greater than zero.");
      return;
    }

    if (!form.reason.trim()) {
      setError("Please enter a reason for this stock movement.");
      return;
    }

    setSaving(true);

    try {
      await createStockMovement(shopId, form.productId, {
        type: form.type,
        quantity: amount,
        reason: form.reason.trim(),
      });

      setSuccess("Stock movement recorded successfully.");
      setForm(INITIAL_FORM);
      await loadData();
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          "Unable to record the stock movement."
        )
      );
    } finally {
      setSaving(false);
    }
  }

  if (!shopId) {
    return (
      <main className="p-6">
        <h1 className="text-2xl font-bold">Stock Adjustment</h1>
        <p className="mt-2 text-gray-600">
          Select a shop to manage stock movements.
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-4 md:p-6">
      <header>
        <h1 className="text-2xl font-bold text-gray-900">
          Stock Adjustment
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Record incoming stock, damaged items, and approved corrections.
        </p>
      </header>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700"
        >
          {success}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-xl border border-gray-200 bg-white p-5 shadow-sm md:p-6"
      >
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">
            Product
          </label>
          <select
            value={form.productId}
            onChange={(event) =>
              updateField("productId", event.target.value)
            }
            required
            className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
          >
            <option value="">Select product</option>
            {products.map((product) => (
              <option
                key={product._id || product.id}
                value={product._id || product.id}
              >
                {product.name} — Stock: {product.stockQuantity ?? 0}
              </option>
            ))}
          </select>
        </div>

        {selectedProduct && (
          <div className="rounded-lg bg-gray-50 p-4 text-sm">
            <p>
              <span className="text-gray-500">Current stock:</span>{" "}
              <strong>{selectedProduct.stockQuantity ?? 0}</strong>
            </p>
            <p className="mt-1">
              <span className="text-gray-500">SKU:</span>{" "}
              {selectedProduct.sku || "—"}
            </p>
          </div>
        )}

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">
            Movement type
          </label>
          <select
            value={form.type}
            onChange={(event) => updateField("type", event.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
          >
            <option value="receipt">Stock receipt / incoming stock</option>
            <option value="damage">Damaged stock</option>
            <option value="adjustment">Manual stock correction</option>
          </select>
          <p className="mt-1 text-xs text-gray-500">
            The backend must apply the correct stock increase or decrease for the selected movement type.
          </p>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">
            Quantity
          </label>
          <input
            type="number"
            min="0.001"
            step="any"
            value={form.quantity}
            onChange={(event) =>
              updateField("quantity", event.target.value)
            }
            required
            placeholder="Enter quantity"
            className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">
            Reason / notes
          </label>
          <textarea
            value={form.reason}
            onChange={(event) =>
              updateField("reason", event.target.value)
            }
            required
            rows={3}
            maxLength={500}
            placeholder="Explain why this stock movement is required"
            className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={saving || loading || products.length === 0}
          className="w-full rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {saving ? "Saving movement..." : "Record stock movement"}
        </button>
      </form>

      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-gray-900">
            Recent movements
          </h2>
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="rounded-lg border px-3 py-2 text-sm hover:bg-gray-50 disabled:opacity-60"
          >
            Refresh
          </button>
        </div>

        {loading ? (
          <p className="py-6 text-sm text-gray-500">
            Loading movements...
          </p>
        ) : movements.length === 0 ? (
          <p className="py-6 text-sm text-gray-500">
            No stock movements recorded yet.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="border-b bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-3 py-3">Product</th>
                  <th className="px-3 py-3">Type</th>
                  <th className="px-3 py-3">Quantity</th>
                  <th className="px-3 py-3">Reason</th>
                  <th className="px-3 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {movements.map((movement, index) => (
                  <tr
                    key={movement._id || movement.id || index}
                  >
                    <td className="px-3 py-3">
                      {movement.productName ||
                        movement.product?.name ||
                        movement.productId?.name ||
                        "Product"}
                    </td>
                    <td className="px-3 py-3 capitalize">
                      {movement.type || "—"}
                    </td>
                    <td className="px-3 py-3">
                      {movement.quantity ?? "—"}
                    </td>
                    <td className="px-3 py-3">
                      {movement.reason || "—"}
                    </td>
                    <td className="px-3 py-3">
                      {formatDateTime(
                        movement.createdAt || movement.date
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
