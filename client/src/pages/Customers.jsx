
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useShop } from "../auth/ShopContext";
import {
  getCustomers,
  createCustomer,
  deactivateCustomer,
} from "../api/customerApi";
import { getErrorMessage } from "../api/apiHelpers";

const EMPTY_FORM = {
  name: "",
  phone: "",
  address: "",
  notes: "",
  whatsappConsent: false,
};

export default function Customers() {
  const { shopId } = useShop();
  const navigate = useNavigate();

  const [customers, setCustomers] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadCustomers = useCallback(async () => {
    if (!shopId) {
      setCustomers([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const data = await getCustomers(shopId);
      setCustomers(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load customers."));
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  function handleChange(event) {
    const { name, value, type, checked } = event.target;

    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));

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
      setError("Customer name is required.");
      return;
    }

    setSaving(true);

    try {
      await createCustomer(shopId, {
        name: form.name.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        notes: form.notes.trim(),
        whatsappConsent: form.whatsappConsent,
      });

      setForm(EMPTY_FORM);
      setSuccess("Customer created successfully.");
      await loadCustomers();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to create customer."));
    } finally {
      setSaving(false);
    }
  }

  async function handleDeactivate(customer) {
    const customerId = customer._id || customer.id;

    if (!customerId) {
      setError("This customer has no valid ID.");
      return;
    }

    if (
      !window.confirm(
        `Deactivate customer "${customer.name}"? Their historical sales should remain available.`
      )
    ) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      await deactivateCustomer(shopId, customerId);
      setSuccess("Customer deactivated successfully.");
      await loadCustomers();
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to deactivate customer.")
      );
    }
  }

  const filteredCustomers = useMemo(() => {
    const term = search.trim().toLowerCase();

    return customers.filter((customer) => {
      const searchable = [
        customer.customerCode,
        customer.name,
        customer.phone,
        customer.address,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return !term || searchable.includes(term);
    });
  }, [customers, search]);

  if (!shopId) {
    return (
      <main className="p-6">
        <h1 className="text-2xl font-bold">Customers</h1>
        <p className="mt-2 text-gray-600">Select a shop first.</p>
      </main>
    );
  }

  return (
    <main className="space-y-6 p-4 md:p-6">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Customer Management
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage customer contact details and view customer records.
          </p>
        </div>

        <button
          type="button"
          onClick={loadCustomers}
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
        <h2 className="text-lg font-semibold">Add customer</h2>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">
                Customer name *
              </label>
              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                required
                maxLength={150}
                placeholder="Customer's full name"
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Phone number
              </label>
              <input
                type="tel"
                name="phone"
                value={form.phone}
                onChange={handleChange}
                maxLength={20}
                placeholder="Customer phone number"
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-sm font-medium">
                Address
              </label>
              <textarea
                name="address"
                value={form.address}
                onChange={handleChange}
                rows={2}
                maxLength={500}
                placeholder="Customer address"
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-sm font-medium">
                Notes
              </label>
              <textarea
                name="notes"
                value={form.notes}
                onChange={handleChange}
                rows={2}
                maxLength={1000}
                placeholder="Optional notes"
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
              />
            </div>
          </div>

          <label className="flex items-start gap-3 rounded-lg border border-gray-200 p-4">
            <input
              type="checkbox"
              name="whatsappConsent"
              checked={form.whatsappConsent}
              onChange={handleChange}
              className="mt-1 h-4 w-4 accent-blue-600"
            />
            <span className="text-sm">
              <span className="block font-medium text-gray-900">
                Customer has consented to WhatsApp messages
              </span>
              <span className="mt-1 block text-gray-500">
                Only select this when the customer has actually provided consent. This checkbox does not replace the backend's consent and opt-out checks.
              </span>
            </span>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {saving ? "Saving..." : "Create customer"}
          </button>
        </form>
      </section>

      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h2 className="text-lg font-semibold">
            Customers ({customers.length})
          </h2>

          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search name, code, phone..."
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-gray-500">
            Loading customers...
          </p>
        ) : filteredCustomers.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-500">
            No customers found.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[750px] text-left text-sm">
              <thead className="border-b bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-3 py-3">Customer code</th>
                  <th className="px-3 py-3">Name</th>
                  <th className="px-3 py-3">Phone</th>
                  <th className="px-3 py-3">WhatsApp consent</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y">
                {filteredCustomers.map((customer) => {
                  const customerId = customer._id || customer.id;
                  const active = customer.isActive !== false;

                  return (
                    <tr key={customerId}>
                      <td className="px-3 py-3">
                        {customer.customerCode || "—"}
                      </td>
                      <td className="px-3 py-3 font-medium">
                        {customer.name}
                      </td>
                      <td className="px-3 py-3">
                        {customer.phone || "—"}
                      </td>
                      <td className="px-3 py-3">
                        {customer.whatsappOptOut
                          ? "Opted out"
                          : customer.whatsappConsent
                          ? "Consented"
                          : "Not recorded"}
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
                        <div className="flex flex-wrap gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              navigate(`/customers/${customerId}`)
                            }
                            className="font-medium text-blue-600 hover:underline"
                          >
                            Details
                          </button>

                          {active && (
                            <button
                              type="button"
                              onClick={() => handleDeactivate(customer)}
                              className="font-medium text-red-600 hover:underline"
                            >
                              Deactivate
                            </button>
                          )}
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
    </main>
  );
}
