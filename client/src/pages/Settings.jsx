import { useCallback, useEffect, useState } from "react";
import { useShop } from "../auth/ShopContext";
import api from "../api/api";

const defaultSettings = {
  businessName: "",
  phone: "",
  email: "",
  address: "",
  gstNumber: "",
  currency: "INR",
  timezone: "Asia/Kolkata",
  invoicePrefix: "INV",
  defaultLowStockThreshold: 5,
  invoiceNotes: "",
};

function getSettings(response) {
  const data = response?.data?.data ?? response?.data ?? {};

  return data.settings ?? data;
}

export default function Settings() {
  const { shopId } = useShop();

  const [form, setForm] = useState(defaultSettings);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadSettings = useCallback(async () => {
    if (!shopId) return;

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await api.get(`/shops/${shopId}/settings`);
      const settings = getSettings(response);

      setForm({
        ...defaultSettings,
        ...settings,
        defaultLowStockThreshold:
          settings.defaultLowStockThreshold ?? 5,
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Could not load shop settings."
      );
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));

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

    if (!form.businessName.trim()) {
      setError("Business name is required.");
      return;
    }

    if (
      form.defaultLowStockThreshold === "" ||
      !Number.isInteger(Number(form.defaultLowStockThreshold)) ||
      Number(form.defaultLowStockThreshold) < 0
    ) {
      setError("Low-stock threshold must be a whole number of zero or more.");
      return;
    }

    const payload = {
      businessName: form.businessName.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      address: form.address.trim(),
      gstNumber: form.gstNumber.trim(),
      currency: form.currency,
      timezone: form.timezone,
      invoicePrefix: form.invoicePrefix.trim(),
      defaultLowStockThreshold: Number(form.defaultLowStockThreshold),
      invoiceNotes: form.invoiceNotes.trim(),
    };

    setSaving(true);

    try {
      const response = await api.patch(
        `/shops/${shopId}/settings`,
        payload
      );

      const updatedSettings = getSettings(response);

      setForm((current) => ({
        ...current,
        ...updatedSettings,
        defaultLowStockThreshold:
          updatedSettings.defaultLowStockThreshold ??
          payload.defaultLowStockThreshold,
      }));

      setSuccess("Shop settings saved successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Could not save settings. Please check the fields and try again."
      );
    } finally {
      setSaving(false);
    }
  }

  if (!shopId) {
    return (
      <div className="rounded-xl bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold">Shop Settings</h1>
        <p className="mt-2 text-slate-600">
          Select a shop from the header to manage its settings.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="rounded-xl bg-white p-6 shadow-sm">
        <p className="text-slate-600">Loading shop settings...</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Shop Settings
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage business details and invoice preferences.
          </p>
        </div>

        <button
          type="button"
          onClick={loadSettings}
          disabled={saving}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
        >
          Reload settings
        </button>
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

      <form onSubmit={handleSubmit} className="space-y-6">
        <section className="rounded-xl bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-semibold">Business information</h2>
          <p className="mt-1 text-sm text-slate-500">
            These details identify your shop on invoices and reports.
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="businessName"
                className="mb-1 block text-sm font-medium text-slate-700"
              >
                Business name *
              </label>
              <input
                id="businessName"
                name="businessName"
                value={form.businessName}
                onChange={handleChange}
                required
                maxLength={150}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
                placeholder="Enter your shop name"
              />
            </div>

            <div>
              <label
                htmlFor="phone"
                className="mb-1 block text-sm font-medium text-slate-700"
              >
                Phone number
              </label>
              <input
                id="phone"
                name="phone"
                type="tel"
                value={form.phone}
                onChange={handleChange}
                maxLength={30}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
                placeholder="Business contact number"
              />
            </div>

            <div>
              <label
                htmlFor="email"
                className="mb-1 block text-sm font-medium text-slate-700"
              >
                Business email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                value={form.email}
                onChange={handleChange}
                maxLength={254}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
                placeholder="business@example.com"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="address"
                className="mb-1 block text-sm font-medium text-slate-700"
              >
                Business address
              </label>
              <textarea
                id="address"
                name="address"
                value={form.address}
                onChange={handleChange}
                rows={3}
                maxLength={1000}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
                placeholder="Enter your shop address"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="gstNumber"
                className="mb-1 block text-sm font-medium text-slate-700"
              >
                GST number
              </label>
              <input
                id="gstNumber"
                name="gstNumber"
                value={form.gstNumber}
                onChange={handleChange}
                maxLength={20}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 uppercase"
                placeholder="Enter GSTIN if applicable"
              />
            </div>
          </div>
        </section>

        <section className="rounded-xl bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-semibold">Regional preferences</h2>
          <p className="mt-1 text-sm text-slate-500">
            Set the currency and timezone used by your shop.
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="currency"
                className="mb-1 block text-sm font-medium text-slate-700"
              >
                Currency
              </label>
              <select
                id="currency"
                name="currency"
                value={form.currency}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                <option value="INR">INR — Indian Rupee</option>
                <option value="USD">USD — US Dollar</option>
                <option value="AED">AED — UAE Dirham</option>
                <option value="GBP">GBP — British Pound</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="timezone"
                className="mb-1 block text-sm font-medium text-slate-700"
              >
                Timezone
              </label>
              <select
                id="timezone"
                name="timezone"
                value={form.timezone}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                <option value="Asia/Kolkata">India — Asia/Kolkata</option>
                <option value="Asia/Dubai">UAE — Asia/Dubai</option>
                <option value="Europe/London">UK — Europe/London</option>
                <option value="America/New_York">
                  US Eastern — America/New_York
                </option>
                <option value="UTC">UTC</option>
              </select>
            </div>
          </div>
        </section>

        <section className="rounded-xl bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-semibold">Invoice preferences</h2>
          <p className="mt-1 text-sm text-slate-500">
            Customize the invoice number prefix and footer notes.
          </p>

          <div className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="invoicePrefix"
                className="mb-1 block text-sm font-medium text-slate-700"
              >
                Invoice prefix
              </label>
              <input
                id="invoicePrefix"
                name="invoicePrefix"
                value={form.invoicePrefix}
                onChange={handleChange}
                required
                maxLength={20}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
                placeholder="INV"
              />
              <p className="mt-1 text-xs text-slate-500">
                Used as the prefix for invoice numbers.
              </p>
            </div>

            <div>
              <label
                htmlFor="invoiceNotes"
                className="mb-1 block text-sm font-medium text-slate-700"
              >
                Invoice footer notes
              </label>
              <textarea
                id="invoiceNotes"
                name="invoiceNotes"
                value={form.invoiceNotes}
                onChange={handleChange}
                rows={3}
                maxLength={2000}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
                placeholder="Thank you for shopping with us."
              />
            </div>
          </div>
        </section>

        <section className="rounded-xl bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-semibold">Inventory preferences</h2>
          <p className="mt-1 text-sm text-slate-500">
            Choose the default stock level at which a product is considered low.
          </p>

          <div className="mt-5 max-w-sm">
            <label
              htmlFor="defaultLowStockThreshold"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Default low-stock threshold
            </label>
            <input
              id="defaultLowStockThreshold"
              name="defaultLowStockThreshold"
              type="number"
              min="0"
              step="1"
              required
              value={form.defaultLowStockThreshold}
              onChange={handleChange}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
            <p className="mt-1 text-xs text-slate-500">
              Example: 5 means stock of 5 units or less may be considered low,
              depending on your backend's rule.
            </p>
          </div>
        </section>

        <div className="flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={loadSettings}
            disabled={saving}
            className="rounded-lg border border-slate-300 px-5 py-3 font-medium hover:bg-slate-50 disabled:opacity-50"
          >
            Reset changes
          </button>

          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {saving ? "Saving settings..." : "Save settings"}
          </button>
        </div>
      </form>
    </div>
  );
}
