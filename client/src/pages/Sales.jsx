
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/api";
import { useShop } from "../auth/ShopContext";
import { getSales, createSale } from "../api/salesApi";
import { unwrapList } from "../api/apiHelpers";

function money(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function createRequestKey() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }

  return `sale-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function getErrorMessage(err, fallback) {
  return (
    err.response?.data?.message ||
    err.message ||
    fallback
  );
}

export default function Sales() {
  const { shopId } = useShop();

  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [sales, setSales] = useState([]);
  const [cart, setCart] = useState([]);
  const [search, setSearch] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [discount, setDiscount] = useState("0");
  const [initialPayment, setInitialPayment] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [dueDate, setDueDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadData = useCallback(async () => {
    if (!shopId) {
      setProducts([]);
      setCustomers([]);
      setSales([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [productsResponse, customersResponse, salesData] =
        await Promise.all([
          api.get(`/shops/${shopId}/products`),
          api.get(`/shops/${shopId}/customers`),
          getSales(shopId),
        ]);

      const productsData = unwrapList(productsResponse, [
        "products",
        "items",
      ]);

      const customersData = unwrapList(customersResponse, [
        "customers",
        "items",
      ]);

      setProducts(
        productsData.filter((product) => product.isActive !== false)
      );

      setCustomers(
        customersData.filter((customer) => customer.isActive !== false)
      );

      setSales(salesData);
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          "Could not load sales data. Please try again."
        )
      );
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();

    return products.filter((product) => {
      return (
        !query ||
        product.name?.toLowerCase().includes(query) ||
        product.sku?.toLowerCase().includes(query) ||
        product.barcode?.toLowerCase().includes(query)
      );
    });
  }, [products, search]);

  const subtotal = useMemo(
    () =>
      cart.reduce(
        (sum, item) =>
          sum +
          Number(item.sellingPrice || 0) *
            Number(item.quantity || 0),
        0
      ),
    [cart]
  );

  const safeDiscount = Math.max(0, Number(discount) || 0);
  const total = Math.max(0, subtotal - safeDiscount);
  const safeInitialPayment = Math.max(
    0,
    Number(initialPayment) || 0
  );
  const balanceDue = Math.max(0, total - safeInitialPayment);

  function addToCart(product) {
    setError("");
    setSuccess("");

    const availableStock = Number(product.stockQuantity || 0);

    if (availableStock <= 0) {
      setError(`${product.name} is out of stock.`);
      return;
    }

    setCart((currentCart) => {
      const existing = currentCart.find(
        (item) => item.productId === product._id
      );

      if (existing) {
        if (existing.quantity >= availableStock) {
          setError(
            `Only ${availableStock} units of ${product.name} are available.`
          );
          return currentCart;
        }

        return currentCart.map((item) =>
          item.productId === product._id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [
        ...currentCart,
        {
          productId: product._id,
          name: product.name,
          sku: product.sku || "",
          sellingPrice: Number(product.sellingPrice || 0),
          stockQuantity: availableStock,
          quantity: 1,
        },
      ];
    });
  }

  function changeQuantity(productId, value) {
    const quantity = Number(value);

    if (!Number.isInteger(quantity) || quantity < 1) {
      setCart((currentCart) =>
        currentCart.filter((item) => item.productId !== productId)
      );
      return;
    }

    setCart((currentCart) =>
      currentCart.map((item) => {
        if (item.productId !== productId) return item;

        return {
          ...item,
          quantity: Math.min(quantity, item.stockQuantity),
        };
      })
    );
  }

  function removeFromCart(productId) {
    setCart((currentCart) =>
      currentCart.filter((item) => item.productId !== productId)
    );
  }

  async function handleCreateSale(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!shopId) {
      setError("Select a shop before creating a sale.");
      return;
    }

    if (cart.length === 0) {
      setError("Add at least one product to the cart.");
      return;
    }

    if (safeDiscount > subtotal) {
      setError("Discount cannot be greater than the subtotal.");
      return;
    }

    if (safeInitialPayment > total) {
      setError("Initial payment cannot be greater than the sale total.");
      return;
    }

    if (
      safeInitialPayment > 0 &&
      !["cash", "card", "upi", "bank_transfer", "other"].includes(
        paymentMethod
      )
    ) {
      setError("Select a valid payment method.");
      return;
    }

    setSaving(true);

    try {
      const payload = {
        customerId: customerId || null,
        items: cart.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
        })),
        discount: safeDiscount,
        initialPayment: safeInitialPayment,
        paymentMethod,
        dueDate: dueDate || null,
      };

      // Generate one key for this sale submission.
      // Reuse this key if retrying the same request.
      const idempotencyKey = createRequestKey();

      await createSale(shopId, payload, idempotencyKey);

      setSuccess("Sale created successfully.");
      setCart([]);
      setCustomerId("");
      setDiscount("0");
      setInitialPayment("0");
      setPaymentMethod("cash");
      setDueDate("");
      setSearch("");

      await loadData();
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          "Could not create the sale. Please check the details and try again."
        )
      );
    } finally {
      setSaving(false);
    }
  }

  if (!shopId) {
    return (
      <div className="rounded-xl bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold">Sales &amp; Billing</h1>
        <p className="mt-2 text-slate-600">
          Select a shop from the header before creating a sale.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Sales &amp; Billing
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Create a sale, accept payment, and track customer dues.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="rounded-lg bg-green-50 p-3 text-sm text-green-700"
        >
          {success}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-xl bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Products</h2>
            <span className="text-sm text-slate-500">
              {filteredProducts.length} products
            </span>
          </div>

          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by product name, SKU or barcode..."
            className="mt-4 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-blue-500"
          />

          <div className="mt-4 max-h-[460px] space-y-3 overflow-y-auto">
            {loading && (
              <p className="text-sm text-slate-500">
                Loading products...
              </p>
            )}

            {!loading && filteredProducts.length === 0 && (
              <p className="text-sm text-slate-500">
                No products found.
              </p>
            )}

            {filteredProducts.map((product) => (
              <div
                key={product._id}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3"
              >
                <div className="min-w-0">
                  <p className="font-medium text-slate-800">
                    {product.name}
                  </p>
                  <p className="text-sm text-slate-500">
                    {product.sku ? `SKU: ${product.sku} · ` : ""}
                    Stock: {product.stockQuantity ?? 0}
                  </p>
                  <p className="mt-1 font-semibold text-slate-900">
                    {money(product.sellingPrice)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => addToCart(product)}
                  disabled={Number(product.stockQuantity || 0) <= 0}
                  className="shrink-0 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  Add
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold">Current sale</h2>

          <form onSubmit={handleCreateSale} className="mt-4 space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Customer (optional)
              </label>
              <select
                value={customerId}
                onChange={(event) => setCustomerId(event.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                <option value="">Walk-in customer</option>
                {customers.map((customer) => (
                  <option key={customer._id} value={customer._id}>
                    {customer.name} (
                    {customer.customerCode || customer.phone || "Customer"})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-3">
              {cart.length === 0 && (
                <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                  Your cart is empty. Add a product to start a sale.
                </p>
              )}

              {cart.map((item) => (
                <div
                  key={item.productId}
                  className="rounded-lg border border-slate-200 p-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium">{item.name}</p>
                      <p className="text-sm text-slate-500">
                        {money(item.sellingPrice)} each
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.productId)}
                      className="text-sm text-red-600 hover:underline"
                    >
                      Remove
                    </button>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-3">
                    <label className="text-sm text-slate-600">
                      Quantity
                      <input
                        type="number"
                        min="1"
                        max={item.stockQuantity}
                        value={item.quantity}
                        onChange={(event) =>
                          changeQuantity(
                            item.productId,
                            event.target.value
                          )
                        }
                        className="ml-2 w-20 rounded-md border border-slate-300 px-2 py-1"
                      />
                    </label>
                    <p className="font-semibold">
                      {money(item.sellingPrice * item.quantity)}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Discount (₹)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={discount}
                onChange={(event) => setDiscount(event.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Initial payment (₹)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={initialPayment}
                onChange={(event) =>
                  setInitialPayment(event.target.value)
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>

            {safeInitialPayment > 0 && (
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Payment method
                </label>
                <select
                  value={paymentMethod}
                  onChange={(event) =>
                    setPaymentMethod(event.target.value)
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                >
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="card">Card</option>
                  <option value="bank_transfer">Bank transfer</option>
                  <option value="other">Other</option>
                </select>
              </div>
            )}

            {balanceDue > 0 && (
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Payment due date (optional)
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(event) => setDueDate(event.target.value)}
                  min={new Date().toISOString().slice(0, 10)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
            )}

            <div className="space-y-2 rounded-lg bg-slate-50 p-4">
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Subtotal</span>
                <span>{money(subtotal)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Discount</span>
                <span>- {money(safeDiscount)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold">
                <span>Total</span>
                <span>{money(total)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Paid now</span>
                <span>{money(safeInitialPayment)}</span>
              </div>
              <div className="flex justify-between text-sm font-semibold text-amber-700">
                <span>Balance due</span>
                <span>{money(balanceDue)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving || loading || cart.length === 0}
              className="w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {saving ? "Creating sale..." : "Complete sale"}
            </button>
          </form>
        </section>
      </div>

      <section className="rounded-xl bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Recent sales</h2>
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-50"
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        {sales.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">
            No sales found for this shop yet.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-3 pr-4">Sale number</th>
                  <th className="py-3 pr-4">Date</th>
                  <th className="py-3 pr-4">Total</th>
                  <th className="py-3 pr-4">Payment status</th>
                  <th className="py-3">Invoice</th>
                </tr>
              </thead>
              <tbody>
                {sales.map((sale) => (
                  <tr key={sale._id} className="border-b border-slate-100">
                    <td className="py-3 pr-4 font-medium">
                      {sale.saleNumber || sale._id}
                    </td>
                    <td className="py-3 pr-4">
                      {sale.createdAt
                        ? new Date(sale.createdAt).toLocaleDateString("en-IN")
                        : "—"}
                    </td>
                    <td className="py-3 pr-4">{money(sale.total)}</td>
                    <td className="py-3 pr-4 capitalize">
                      {sale.paymentStatus || "—"}
                    </td>
                    <td className="py-3">
                      <Link
                        to={`/sales/${sale._id}/invoice`}
                        className="font-medium text-blue-600 hover:underline"
                      >
                        View
                      </Link>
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
