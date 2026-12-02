
import { useCallback, useEffect, useMemo, useState } from "react";
import { useShop } from "../auth/ShopContext";
import {
  getInventoryProducts,
  getLowStockProducts,
  getStockMovements,
} from "../api/inventoryApi";
import { getErrorMessage, formatDateTime } from "../api/apiHelpers";

function money(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function quantity(value) {
  return Number(value || 0).toLocaleString("en-IN");
}

export default function Inventory() {
  const { shopId } = useShop();

  const [products, setProducts] = useState([]);
  const [lowStockProducts, setLowStockProducts] = useState([]);
  const [movements, setMovements] = useState([]);
  const [search, setSearch] = useState("");
  const [movementFilter, setMovementFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadInventory = useCallback(async () => {
    if (!shopId) {
      setProducts([]);
      setLowStockProducts([]);
      setMovements([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [productData, lowStockData, movementData] =
        await Promise.all([
          getInventoryProducts(shopId),
          getLowStockProducts(shopId),
          getStockMovements(shopId),
        ]);

      setProducts(Array.isArray(productData) ? productData : []);
      setLowStockProducts(
        Array.isArray(lowStockData) ? lowStockData : []
      );
      setMovements(Array.isArray(movementData) ? movementData : []);
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to load inventory.")
      );
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();

    return products.filter((product) =>
      [
        product.name,
        product.sku,
        product.barcode,
        product.categoryName,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term))
    );
  }, [products, search]);

  const filteredMovements = useMemo(() => {
    const term = search.trim().toLowerCase();

    return movements.filter((movement) => {
      const type = String(movement.type || "").toLowerCase();

      const matchesType =
        movementFilter === "all" || type === movementFilter;

      const productName =
        movement.productName ||
        movement.product?.name ||
        movement.productId?.name ||
        "";

      const matchesSearch =
        !term ||
        String(productName).toLowerCase().includes(term) ||
        type.includes(term) ||
        String(movement.reason || "").toLowerCase().includes(term);

      return matchesType && matchesSearch;
    });
  }, [movements, search, movementFilter]);

  const totalUnits = products.reduce(
    (sum, product) => sum + (Number(product.stockQuantity) || 0),
    0
  );

  const inventoryCostValue = products.reduce(
    (sum, product) =>
      sum +
      (Number(product.stockQuantity) || 0) *
        (Number(product.costPrice) || 0),
    0
  );

  if (!shopId) {
    return (
      <main className="p-6">
        <h1 className="text-2xl font-bold">Inventory</h1>
        <p className="mt-2 text-gray-600">
          Select a shop to view its inventory.
        </p>
      </main>
    );
  }

  return (
    <main className="space-y-6 p-4 md:p-6">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Inventory Management
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Monitor stock levels and review stock movements.
          </p>
        </div>

        <button
          type="button"
          onClick={loadInventory}
          disabled={loading}
          className="rounded-lg border px-4 py-2 text-sm font-medium hover:bg-gray-50 disabled:opacity-60"
        >
          {loading ? "Loading..." : "Refresh"}
        </button>
      </header>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
          <button
            type="button"
            onClick={loadInventory}
            className="ml-3 font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Products", value: products.length },
          { label: "Total units in stock", value: quantity(totalUnits) },
          { label: "Low-stock products", value: lowStockProducts.length },
          { label: "Inventory cost value", value: money(inventoryCostValue) },
        ].map((item) => (
          <article
            key={item.label}
            className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
          >
            <p className="text-sm text-gray-500">{item.label}</p>
            <p className="mt-2 text-2xl font-bold text-gray-900">
              {loading ? "—" : item.value}
            </p>
          </article>
        ))}
      </section>

      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900">
          Low-stock alerts
        </h2>

        {loading ? (
          <p className="py-6 text-sm text-gray-500">Loading products...</p>
        ) : lowStockProducts.length === 0 ? (
          <p className="py-6 text-sm text-gray-500">
            No low-stock products found.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[550px] text-left text-sm">
              <thead className="border-b bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-3 py-3">Product</th>
                  <th className="px-3 py-3">SKU</th>
                  <th className="px-3 py-3">Current stock</th>
                  <th className="px-3 py-3">Threshold</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {lowStockProducts.map((product) => (
                  <tr key={product._id || product.id}>
                    <td className="px-3 py-3 font-medium">
                      {product.name}
                    </td>
                    <td className="px-3 py-3">
                      {product.sku || "—"}
                    </td>
                    <td className="px-3 py-3 font-semibold text-red-600">
                      {quantity(product.stockQuantity)}
                    </td>
                    <td className="px-3 py-3">
                      {quantity(product.lowStockThreshold)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900">
          Current stock
        </h2>

        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search products, SKU, or barcode..."
          className="mt-4 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
        />

        {loading ? (
          <p className="py-6 text-gray-500">Loading stock...</p>
        ) : filteredProducts.length === 0 ? (
          <p className="py-6 text-sm text-gray-500">
            No matching products found.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-sm">
              <thead className="border-b bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-3 py-3">Product</th>
                  <th className="px-3 py-3">SKU</th>
                  <th className="px-3 py-3">Stock</th>
                  <th className="px-3 py-3">Cost price</th>
                  <th className="px-3 py-3">Selling price</th>
                  <th className="px-3 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredProducts.map((product) => {
                  const stock = Number(product.stockQuantity) || 0;
                  const threshold =
                    Number(product.lowStockThreshold) || 0;
                  const isLow = stock <= threshold;

                  return (
                    <tr key={product._id || product.id}>
                      <td className="px-3 py-3 font-medium">
                        {product.name}
                      </td>
                      <td className="px-3 py-3">
                        {product.sku || "—"}
                      </td>
                      <td className="px-3 py-3">{quantity(stock)}</td>
                      <td className="px-3 py-3">
                        {money(product.costPrice)}
                      </td>
                      <td className="px-3 py-3">
                        {money(product.sellingPrice)}
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`rounded-full px-2 py-1 text-xs font-medium ${
                            isLow
                              ? "bg-red-100 text-red-700"
                              : "bg-green-100 text-green-700"
                          }`}
                        >
                          {isLow ? "Low stock" : "In stock"}
                        </span>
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
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h2 className="text-lg font-semibold text-gray-900">
            Stock movement history
          </h2>

          <select
            value={movementFilter}
            onChange={(event) => setMovementFilter(event.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="all">All movement types</option>
            <option value="opening">Opening</option>
            <option value="receipt">Receipt</option>
            <option value="sale">Sale</option>
            <option value="adjustment">Adjustment</option>
            <option value="damage">Damage</option>
            <option value="return">Return</option>
          </select>
        </div>

        {loading ? (
          <p className="py-6 text-gray-500">Loading movements...</p>
        ) : filteredMovements.length === 0 ? (
          <p className="py-6 text-sm text-gray-500">
            No stock movements found.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-sm">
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
                {filteredMovements.map((movement, index) => (
                  <tr
                    key={movement._id || movement.id || index}
                  >
                    <td className="px-3 py-3 font-medium">
                      {movement.productName ||
                        movement.product?.name ||
                        movement.productId?.name ||
                        "Product"}
                    </td>
                    <td className="px-3 py-3 capitalize">
                      {movement.type || "—"}
                    </td>
                    <td className="px-3 py-3">
                      {quantity(movement.quantity)}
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
