
import { useCallback, useEffect, useMemo, useState } from "react";
import { useShop } from "../auth/ShopContext";
import {
  getProducts,
  createProduct,
  updateProduct,
} from "../api/productApi";
import { getCategories } from "../api/categoryApi";
import { getErrorMessage } from "../api/apiHelpers";

const EMPTY_FORM = {
  name: "",
  categoryId: "",
  sku: "",
  barcode: "",
  unit: "piece",
  costPrice: "",
  sellingPrice: "",
  openingStock: "0",
  lowStockThreshold: "5",
};

const UNITS = [
  "piece",
  "kg",
  "gram",
  "litre",
  "ml",
  "box",
  "packet",
  "dozen",
  "meter",
];

function money(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

export default function Products() {
  const { shopId } = useShop();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadData = useCallback(async () => {
    if (!shopId) {
      setProducts([]);
      setCategories([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [productData, categoryData] = await Promise.all([
        getProducts(shopId),
        getCategories(shopId),
      ]);

      setProducts(Array.isArray(productData) ? productData : []);
      setCategories(Array.isArray(categoryData) ? categoryData : []);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load products."));
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeCategories = useMemo(
    () => categories.filter((category) => category.isActive !== false),
    [categories]
  );

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();

    return products.filter((product) => {
      const searchable = [
        product.name,
        product.sku,
        product.barcode,
        product.category?.name,
        product.categoryName,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return !term || searchable.includes(term);
    });
  }, [products, search]);

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((current) => ({ ...current, [name]: value }));
    setSuccess("");
  }

  function startEditing(product) {
    setEditingId(product._id || product.id);

    setForm({
      name: product.name || "",
      categoryId:
        product.categoryId?._id ||
        product.categoryId ||
        product.category?._id ||
        "",
      sku: product.sku || "",
      barcode: product.barcode || "",
      unit: product.unit || "piece",
      costPrice: String(product.costPrice ?? ""),
      sellingPrice: String(product.sellingPrice ?? ""),
      openingStock: "0",
      lowStockThreshold: String(product.lowStockThreshold ?? 5),
    });

    setError("");
    setSuccess("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEditing() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError("");
    setSuccess("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!shopId) {
      setError("Please select a shop first.");
      return;
    }

    const costPrice = Number(form.costPrice);
    const sellingPrice = Number(form.sellingPrice);
    const lowStockThreshold = Number(form.lowStockThreshold);
    const openingStock = Number(form.openingStock);

    if (!form.name.trim()) {
      setError("Product name is required.");
      return;
    }

    if (!form.categoryId) {
      setError("Please select a category.");
      return;
    }

    if (
      !Number.isFinite(costPrice) ||
      costPrice < 0 ||
      !Number.isFinite(sellingPrice) ||
      sellingPrice < 0
    ) {
      setError("Prices must be valid numbers and cannot be negative.");
      return;
    }

    if (
      !Number.isFinite(lowStockThreshold) ||
      lowStockThreshold < 0
    ) {
      setError("Low-stock threshold must be zero or greater.");
      return;
    }

    if (
      !editingId &&
      (!Number.isFinite(openingStock) || openingStock < 0)
    ) {
      setError("Opening stock must be zero or greater.");
      return;
    }

    const payload = {
      name: form.name.trim(),
      categoryId: form.categoryId,
      sku: form.sku.trim(),
      barcode: form.barcode.trim(),
      unit: form.unit,
      costPrice,
      sellingPrice,
      lowStockThreshold,
    };

    // Opening stock is sent only when creating a product.
    // The backend should record it as an opening stock movement.
    if (!editingId) {
      payload.openingStock = openingStock;
    }

    setSaving(true);

    try {
      if (editingId) {
        await updateProduct(shopId, editingId, payload);
        setSuccess("Product updated successfully.");
      } else {
        await createProduct(shopId, payload);
        setSuccess("Product created successfully.");
      }

      setEditingId(null);
      setForm(EMPTY_FORM);
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to save product."));
    } finally {
      setSaving(false);
    }
  }

  if (!shopId) {
    return (
      <main className="p-6">
        <h1 className="text-2xl font-bold">Products</h1>
        <p className="mt-2 text-gray-600">Select a shop first.</p>
      </main>
    );
  }

  return (
    <main className="space-y-6 p-4 md:p-6">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Product Management
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Add products, manage prices, and review stock levels.
          </p>
        </div>

        <button
          type="button"
          onClick={loadData}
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

      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold">
          {editingId ? "Edit product" : "Add product"}
        </h2>

        {activeCategories.length === 0 && (
          <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            Create an active category before adding products.
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">
                Product name *
              </label>
              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                required
                maxLength={150}
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                placeholder="e.g. Basmati Rice"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Category *
              </label>
              <select
                name="categoryId"
                value={form.categoryId}
                onChange={handleChange}
                required
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
              >
                <option value="">Select category</option>
                {activeCategories.map((category) => (
                  <option
                    key={category._id || category.id}
                    value={category._id || category.id}
                  >
                    {category.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                SKU
              </label>
              <input
                name="sku"
                value={form.sku}
                onChange={handleChange}
                maxLength={100}
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                placeholder="Optional unique SKU"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Barcode
              </label>
              <input
                name="barcode"
                value={form.barcode}
                onChange={handleChange}
                maxLength={100}
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                placeholder="Optional barcode"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Unit *
              </label>
              <select
                name="unit"
                value={form.unit}
                onChange={handleChange}
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
              >
                {UNITS.map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Cost price (₹) *
              </label>
              <input
                type="number"
                name="costPrice"
                value={form.costPrice}
                onChange={handleChange}
                min="0"
                step="0.01"
                required
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Selling price (₹) *
              </label>
              <input
                type="number"
                name="sellingPrice"
                value={form.sellingPrice}
                onChange={handleChange}
                min="0"
                step="0.01"
                required
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Low-stock threshold *
              </label>
              <input
                type="number"
                name="lowStockThreshold"
                value={form.lowStockThreshold}
                onChange={handleChange}
                min="0"
                step="1"
                required
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
              />
            </div>

            {!editingId && (
              <div className="md:col-span-2">
                <label className="mb-1 block text-sm font-medium">
                  Opening stock
                </label>
                <input
                  type="number"
                  name="openingStock"
                  value={form.openingStock}
                  onChange={handleChange}
                  min="0"
                  step="any"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                />
                <p className="mt-1 text-xs text-gray-500">
                  This is used only when creating a product. Later stock changes belong in Inventory or Stock Adjustment.
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={
                saving ||
                (!editingId && activeCategories.length === 0)
              }
              className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {saving
                ? "Saving..."
                : editingId
                ? "Update product"
                : "Create product"}
            </button>

            {editingId && (
              <button
                type="button"
                onClick={cancelEditing}
                disabled={saving}
                className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm hover:bg-gray-50"
              >
                Cancel edit
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h2 className="text-lg font-semibold">
            Products ({products.length})
          </h2>

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search name, SKU, barcode..."
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-gray-500">
            Loading products...
          </p>
        ) : filteredProducts.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-500">
            No products found.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="border-b bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-3 py-3">Product</th>
                  <th className="px-3 py-3">SKU</th>
                  <th className="px-3 py-3">Category</th>
                  <th className="px-3 py-3">Stock</th>
                  <th className="px-3 py-3">Cost</th>
                  <th className="px-3 py-3">Selling price</th>
                  <th className="px-3 py-3">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y">
                {filteredProducts.map((product) => (
                  <tr key={product._id || product.id}>
                    <td className="px-3 py-3 font-medium">
                      {product.name}
                    </td>
                    <td className="px-3 py-3">{product.sku || "—"}</td>
                    <td className="px-3 py-3">
                      {product.category?.name ||
                        product.categoryName ||
                        "—"}
                    </td>
                    <td className="px-3 py-3">
                      {product.stockQuantity ?? 0} {product.unit || ""}
                    </td>
                    <td className="px-3 py-3">
                      {money(product.costPrice)}
                    </td>
                    <td className="px-3 py-3">
                      {money(product.sellingPrice)}
                    </td>
                    <td className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => startEditing(product)}
                        className="font-medium text-blue-600 hover:underline"
                      >
                        Edit
                      </button>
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
