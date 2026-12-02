
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/api";
import { useShop } from "../auth/ShopContext";

export default function CreateShop() {
  const navigate = useNavigate();
  const { refreshShops } = useShop();

  const [form, setForm] = useState({
    name: "",
    category: "",
    phone: "",
    address: "",
  });

  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSaving(true);

    try {
      await api.post("/shops", {
        name: form.name.trim(),
        category: form.category.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
      });

      const updatedShops = await refreshShops();

      if (!updatedShops.length) {
        setError(
          "Shop was submitted, but we could not load your shop list. Please refresh and try again."
        );
        return;
      }

      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Could not create your shop. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6">
          <p className="text-sm font-semibold text-blue-600">
            SHOPFLOW SETUP
          </p>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            Create your shop
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Add your business details to get started.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="name" className="mb-1 block text-sm font-medium">
              Shop name *
            </label>
            <input
              id="name"
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="e.g. Rajiv General Store"
              required
              maxLength={100}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500"
            />
          </div>

          {/* <div>
            <label
              htmlFor="category"
              className="mb-1 block text-sm font-medium"
            >
              Shop category *
            </label>
            <input
              id="category"
              name="category"
              value={form.category}
              onChange={handleChange}
              placeholder="e.g. Grocery, Clothing, Wholesale"
              required
              maxLength={100}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500"
            />
          </div> */}

          
<div>
  <label
    htmlFor="category"
    className="mb-1 block text-sm font-medium"
  >
    Shop size / business type *
  </label>

  <select
    id="category"
    name="category"
    value={form.category}
    onChange={handleChange}
    required
    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 outline-none focus:border-blue-500"
  >
    <option value="">Select your shop size</option>
    <option value="small">Small shop</option>
    <option value="medium">Medium shop</option>
    <option value="wholesale">Wholesale business</option>
    <option value="enterprise">Enterprise</option>
  </select>
</div>


          <div>
            <label htmlFor="phone" className="mb-1 block text-sm font-medium">
              Business phone
            </label>
            <input
              id="phone"
              name="phone"
              type="tel"
              value={form.phone}
              onChange={handleChange}
              placeholder="Enter phone number"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label
              htmlFor="address"
              className="mb-1 block text-sm font-medium"
            >
              Shop address
            </label>
            <textarea
              id="address"
              name="address"
              value={form.address}
              onChange={handleChange}
              placeholder="Enter shop address"
              rows={3}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500"
            />
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Creating shop..." : "Create shop"}
          </button>
        </form>
      </div>
    </div>
  );
}



