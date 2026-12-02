
import { useCallback, useEffect, useState } from "react";
import { getErrorMessage } from "../api/apiHelpers";
import { getSuppliers, createSupplier } from "../api/supplierApi";
import { useShop } from "../auth/ShopContext";

const emptyForm = {
  name: "",
  phone: "",
  email: "",
  address: "",
  notes: "",
};

export default function Suppliers() {
  const { shopId } = useShop();

  const [suppliers, setSuppliers] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadSuppliers = useCallback(async () => {
    if (!shopId) {
      setSuppliers([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const data = await getSuppliers(shopId);
      setSuppliers(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load suppliers."));
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  useEffect(() => {
    loadSuppliers();
  }, [loadSuppliers]);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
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
      setError("Supplier name is required.");
      return;
    }

    setSaving(true);

    try {
      await createSupplier(shopId, {
        name: form.name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        address: form.address.trim(),
        notes: form.notes.trim(),
      });

      setForm(emptyForm);
      setSuccess("Supplier added successfully.");
      await loadSuppliers();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to add supplier."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Suppliers</h1>
        <p className="mt-1 text-sm text-gray-500">
          Manage supplier contact information for your shop.
        </p>
      </div>

      {!shopId && (
        <p className="rounded-lg bg-yellow-50 p-4 text-sm text-yellow-800">
          Select a shop to manage its suppliers.
        </p>
      )}

      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {success && (
        <p className="rounded-lg bg-green-50 p-3 text-sm text-green-700">
          {success}
        </p>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border bg-white p-5 shadow-sm"
      >
        <h2 className="text-lg font-semibold">Add supplier</h2>

        <div className="grid gap-4 md:grid-cols-2">
          <input
            name="name"
            value={form.name}
            onChange={handleChange}
            placeholder="Supplier name *"
            required
            className="rounded-lg border p-3"
          />

          <input
            name="phone"
            value={form.phone}
            onChange={handleChange}
            placeholder="Phone number"
            className="rounded-lg border p-3"
          />

          <input
            name="email"
            type="email"
            value={form.email}
            onChange={handleChange}
            placeholder="Email address"
            className="rounded-lg border p-3"
          />

          <input
            name="address"
            value={form.address}
            onChange={handleChange}
            placeholder="Address"
            className="rounded-lg border p-3"
          />

          <textarea
            name="notes"
            value={form.notes}
            onChange={handleChange}
            placeholder="Notes"
            rows={3}
            className="rounded-lg border p-3 md:col-span-2"
          />
        </div>

        <button
          type="submit"
          disabled={saving || !shopId}
          className="rounded-lg bg-blue-600 px-5 py-3 font-medium text-white disabled:opacity-50"
        >
          {saving ? "Saving..." : "Add supplier"}
        </button>
      </form>

      <section className="overflow-hidden rounded-xl border bg-white shadow-sm">
        <div className="flex items-center justify-between border-b p-5">
          <h2 className="text-lg font-semibold">Supplier list</h2>
          <button
            type="button"
            onClick={loadSuppliers}
            disabled={loading || !shopId}
            className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50"
          >
            Refresh
          </button>
        </div>

        {loading ? (
          <p className="p-5 text-gray-500">Loading suppliers...</p>
        ) : suppliers.length === 0 ? (
          <p className="p-5 text-gray-500">No suppliers found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="p-4">Supplier</th>
                  <th className="p-4">Phone</th>
                  <th className="p-4">Email</th>
                  <th className="p-4">Address</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {suppliers.map((supplier) => (
                  <tr key={supplier._id || supplier.id}>
                    <td className="p-4 font-medium">
                      {supplier.name || "—"}
                    </td>
                    <td className="p-4">{supplier.phone || "—"}</td>
                    <td className="p-4">{supplier.email || "—"}</td>
                    <td className="p-4">{supplier.address || "—"}</td>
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
