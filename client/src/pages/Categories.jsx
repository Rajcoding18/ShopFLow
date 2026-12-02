
import { useCallback, useEffect, useState } from "react";
import { useShop } from "../auth/ShopContext";
import {
  getCategories,
  createCategory,
  updateCategory,
} from "../api/categoryApi";
import { getErrorMessage } from "../api/apiHelpers";

const INITIAL_FORM = {
  name: "",
  description: "",
};

export default function Categories() {
  const { shopId } = useShop();

  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(INITIAL_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");

  const loadCategories = useCallback(async () => {
    if (!shopId) {
      setCategories([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const data = await getCategories(shopId);
      setCategories(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load categories."));
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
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

    if (!form.name.trim()) {
      setError("Category name is required.");
      return;
    }

    setSaving(true);

    try {
      await createCategory(shopId, {
        name: form.name.trim(),
        description: form.description.trim(),
      });

      setForm(INITIAL_FORM);
      setSuccess("Category created successfully.");
      await loadCategories();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to create category."));
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(category) {
    const categoryId = category._id || category.id;

    if (!categoryId) {
      setError("This category has no valid ID.");
      return;
    }

    const currentlyActive = category.isActive !== false;
    const action = currentlyActive ? "deactivate" : "activate";

    if (
      !window.confirm(
        `Are you sure you want to ${action} "${category.name}"?`
      )
    ) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      await updateCategory(shopId, categoryId, {
        isActive: !currentlyActive,
      });

      setSuccess(`Category ${action}d successfully.`);
      await loadCategories();
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          "Unable to update category. Check the backend update endpoint."
        )
      );
    }
  }

  const filteredCategories = categories.filter((category) => {
    const term = search.trim().toLowerCase();

    return (
      !term ||
      String(category.name || "").toLowerCase().includes(term) ||
      String(category.description || "").toLowerCase().includes(term)
    );
  });

  if (!shopId) {
    return (
      <main className="p-6">
        <h1 className="text-2xl font-bold">Categories</h1>
        <p className="mt-2 text-gray-600">Select a shop first.</p>
      </main>
    );
  }

  return (
    <main className="space-y-6 p-4 md:p-6">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Product Categories
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Organize your shop products into categories.
          </p>
        </div>

        <button
          type="button"
          onClick={loadCategories}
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
        <h2 className="text-lg font-semibold">Add category</h2>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">
              Category name *
            </label>
            <input
              name="name"
              value={form.name}
              onChange={handleChange}
              required
              maxLength={100}
              placeholder="e.g. Groceries"
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              Description
            </label>
            <textarea
              name="description"
              value={form.description}
              onChange={handleChange}
              maxLength={500}
              rows={3}
              placeholder="Optional category description"
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {saving ? "Creating..." : "Create category"}
          </button>
        </form>
      </section>

      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h2 className="text-lg font-semibold">
            All categories ({categories.length})
          </h2>

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search categories..."
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-gray-500">
            Loading categories...
          </p>
        ) : filteredCategories.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-500">
            No categories found.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[550px] text-left text-sm">
              <thead className="border-b bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-3 py-3">Name</th>
                  <th className="px-3 py-3">Description</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y">
                {filteredCategories.map((category) => {
                  const active = category.isActive !== false;

                  return (
                    <tr key={category._id || category.id}>
                      <td className="px-3 py-3 font-medium">
                        {category.name}
                      </td>
                      <td className="px-3 py-3 text-gray-600">
                        {category.description || "—"}
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`rounded-full px-2 py-1 text-xs ${
                            active
                              ? "bg-green-100 text-green-700"
                              : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(category)}
                          className="font-medium text-blue-600 hover:underline"
                        >
                          {active ? "Deactivate" : "Activate"}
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
    </main>
  );
}
