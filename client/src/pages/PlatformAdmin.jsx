import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/api";

const inputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500";

const buttonClass =
  "rounded-lg px-3 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50";

function formatDate(date) {
  if (!date) return "Not set";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return "Invalid date";

  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function statusStyle(status) {
  switch (status) {
    case "active":
      return "bg-emerald-500/10 text-emerald-400";
    case "trialing":
      return "bg-blue-500/10 text-blue-400";
    case "suspended":
    case "cancelled":
      return "bg-red-500/10 text-red-400";
    case "past_due":
      return "bg-amber-500/10 text-amber-400";
    default:
      return "bg-slate-700 text-slate-300";
  }
}

const emptyPlan = {
  name: "",
  code: "",
  description: "",
  monthlyPrice: "0",
  yearlyPrice: "0",
  products: "-1",
  customers: "-1",
  staff: "-1",
  features: "",
  isActive: true,
  sortOrder: "0",
};

export default function PlatformAdmin() {
  const [overview, setOverview] = useState(null);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("shops");
  const [detailsShop, setDetailsShop] = useState(null);

  const [selectedShop, setSelectedShop] = useState(null);
  const [subscriptionForm, setSubscriptionForm] = useState({
    planId: "",
    status: "active",
    billingCycle: "monthly",
    currentPeriodEnd: "",
    trialEndsAt: "",
    cancelAtPeriodEnd: false,
    notes: "",
  });

  const [editingPlanId, setEditingPlanId] = useState(null);
  const [planForm, setPlanForm] = useState(emptyPlan);

  async function loadData() {
    setLoading(true);
    setError("");

    try {
      const [overviewResponse, plansResponse] = await Promise.all([
        api.get("/platform-admin/overview"),
        api.get("/platform-admin/plans"),
      ]);

      setOverview(overviewResponse.data?.data ?? null);
      setPlans(plansResponse.data?.data ?? []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load platform admin data."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const shops = overview?.shops ?? [];

  const filteredShops = shops.filter((shop) => {
    const searchText = search.toLowerCase();

    return (
      (shop.name || "").toLowerCase().includes(searchText) ||
      (shop.slug || "").toLowerCase().includes(searchText) ||
      String(shop._id || "").toLowerCase().includes(searchText) ||
      String(shop.ownerId || "").toLowerCase().includes(searchText) ||
      (shop.subscription?.planId?.name || "")
        .toLowerCase()
        .includes(searchText)
    );
  });

  const subscriptionCounts = shops.reduce(
    (counts, shop) => {
      const status = shop.subscription?.status || "unassigned";
      counts[status] = (counts[status] || 0) + 1;
      return counts;
    },
    {}
  );

  function openSubscriptionEditor(shop) {
    const subscription = shop.subscription;

    setSelectedShop(shop);
    setSubscriptionForm({
      planId: subscription?.planId?._id || "",
      status: subscription?.status || "active",
      billingCycle: subscription?.billingCycle || "monthly",
      currentPeriodEnd: subscription?.currentPeriodEnd
        ? new Date(subscription.currentPeriodEnd)
          .toISOString()
          .slice(0, 10)
        : "",
      trialEndsAt: subscription?.trialEndsAt
        ? new Date(subscription.trialEndsAt)
          .toISOString()
          .slice(0, 10)
        : "",
      cancelAtPeriodEnd: subscription?.cancelAtPeriodEnd || false,
      notes: subscription?.notes || "",
    });
  }

  async function saveSubscription(event) {
    event.preventDefault();

    if (!selectedShop) return;

    if (!subscriptionForm.planId) {
      setError("Please select a subscription plan.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    try {
      await api.post(
        `/platform-admin/shops/${selectedShop._id}/subscription`,
        {
          planId: subscriptionForm.planId,
          status: subscriptionForm.status,
          billingCycle: subscriptionForm.billingCycle,
          currentPeriodEnd: subscriptionForm.currentPeriodEnd
            ? new Date(
              `${subscriptionForm.currentPeriodEnd}T23:59:59.000Z`
            ).toISOString()
            : null,
          trialEndsAt: subscriptionForm.trialEndsAt
            ? new Date(
              `${subscriptionForm.trialEndsAt}T23:59:59.000Z`
            ).toISOString()
            : null,
          cancelAtPeriodEnd: subscriptionForm.cancelAtPeriodEnd,
          notes: subscriptionForm.notes,
        }
      );

      setSelectedShop(null);
      setNotice("Subscription assigned successfully.");
      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Could not assign the subscription."
      );
    } finally {
      setSaving(false);
    }
  }

  async function changeSubscriptionStatus(shop, status) {
    if (!shop.subscription) {
      setError("Assign a plan to this shop before changing its status.");
      return;
    }

    const confirmed = window.confirm(
      `Change ${shop.name} subscription status to "${status}"?`
    );

    if (!confirmed) return;

    setError("");
    setNotice("");
    setSaving(true);

    try {
      await api.patch(
        `/platform-admin/shops/${shop._id}/subscription/status`,
        { status }
      );

      setNotice(`Subscription status changed to ${status}.`);
      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Could not update the subscription status."
      );
    } finally {
      setSaving(false);
    }
  }

  function startNewPlan() {
    setEditingPlanId(null);
    setPlanForm({ ...emptyPlan });
    setActiveTab("plans");
  }

  function startEditPlan(plan) {
    setEditingPlanId(plan._id);
    setPlanForm({
      name: plan.name || "",
      code: plan.code || "",
      description: plan.description || "",
      monthlyPrice: String(plan.monthlyPrice ?? 0),
      yearlyPrice: String(plan.yearlyPrice ?? 0),
      products: String(plan.limits?.products ?? -1),
      customers: String(plan.limits?.customers ?? -1),
      staff: String(plan.limits?.staff ?? -1),
      features: (plan.features || []).join("\n"),
      isActive: plan.isActive ?? true,
      sortOrder: String(plan.sortOrder ?? 0),
    });
  }

  async function savePlan(event) {
    event.preventDefault();

    setSaving(true);
    setError("");
    setNotice("");

    const payload = {
      name: planForm.name.trim(),
      code: planForm.code.trim(),
      description: planForm.description,
      monthlyPrice: Number(planForm.monthlyPrice),
      yearlyPrice: Number(planForm.yearlyPrice),
      limits: {
        products: Number(planForm.products),
        customers: Number(planForm.customers),
        staff: Number(planForm.staff),
      },
      features: planForm.features
        .split("\n")
        .map((feature) => feature.trim())
        .filter(Boolean),
      isActive: planForm.isActive,
      sortOrder: Number(planForm.sortOrder),
    };

    try {
      if (editingPlanId) {
        await api.patch(
          `/platform-admin/plans/${editingPlanId}`,
          payload
        );
        setNotice("Plan updated successfully.");
      } else {
        await api.post("/platform-admin/plans", payload);
        setNotice("Plan created successfully.");
      }

      setEditingPlanId(null);
      setPlanForm({ ...emptyPlan });
      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Could not save the plan. Check the form values."
      );
    } finally {
      setSaving(false);
    }
  }

  const stats = [
    {
      label: "Total Shops",
      value: overview?.totalShops ?? 0,
      detail: "Registered shops",
    },
    {
      label: "Total Plans",
      value: overview?.totalPlans ?? plans.length,
      detail: "Subscription plans",
    },
    {
      label: "Active Plans",
      value: overview?.activePlans ?? 0,
      detail: "Available for assignment",
    },
    {
      label: "Active Subscriptions",
      value: subscriptionCounts.active || 0,
      detail: "Currently marked active",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/70">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-5">
          <div>
            <p className="text-sm font-semibold tracking-[0.2em] text-indigo-400">
              SHOPFLOW
            </p>
            <h1 className="mt-1 text-2xl font-bold">
              Platform Admin
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Manage shops, plans and subscriptions.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={loadData}
              disabled={loading || saving}
              className={`${buttonClass} border border-slate-700 hover:bg-slate-800`}
            >
              Refresh
            </button>
            <Link
              to="/dashboard"
              className={`${buttonClass} bg-indigo-600 hover:bg-indigo-500`}
            >
              Shop Dashboard
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-5 py-8">
        {error && (
          <div className="rounded-xl border border-red-900 bg-red-950/40 p-4 text-sm text-red-200">
            {error}
            <button
              className="ml-3 underline"
              onClick={() => setError("")}
            >
              Dismiss
            </button>
          </div>
        )}

        {notice && (
          <div className="rounded-xl border border-emerald-900 bg-emerald-950/30 p-4 text-sm text-emerald-300">
            {notice}
            <button
              className="ml-3 underline"
              onClick={() => setNotice("")}
            >
              Dismiss
            </button>
          </div>
        )}

        {loading && !overview ? (
          <p className="py-12 text-center text-slate-400">
            Loading platform data...
          </p>
        ) : (
          <>
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {stats.map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-slate-800 bg-slate-900 p-5"
                >
                  <p className="text-sm text-slate-400">
                    {stat.label}
                  </p>
                  <p className="mt-3 text-3xl font-bold">
                    {stat.value}
                  </p>
                  <p className="mt-2 text-xs text-slate-500">
                    {stat.detail}
                  </p>
                </div>
              ))}
            </section>

            <section className="flex flex-wrap gap-2 border-b border-slate-800 pb-4">
              <button
                onClick={() => setActiveTab("shops")}
                className={`${buttonClass} ${activeTab === "shops"
                  ? "bg-indigo-600"
                  : "bg-slate-900 text-slate-300 hover:bg-slate-800"
                  }`}
              >
                Shops & Subscriptions
              </button>
              <button
                onClick={() => setActiveTab("plans")}
                className={`${buttonClass} ${activeTab === "plans"
                  ? "bg-indigo-600"
                  : "bg-slate-900 text-slate-300 hover:bg-slate-800"
                  }`}
              >
                Subscription Plans
              </button>
            </section>

            {activeTab === "shops" && (
              <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 p-5">
                  <div>
                    <h2 className="text-lg font-semibold">
                      All Shops
                    </h2>
                    <p className="mt-1 text-sm text-slate-400">
                      Assign plans and manage subscription status.
                    </p>
                  </div>
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search shops, IDs, plans..."
                    className={`${inputClass} sm:max-w-xs`}
                  />
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[850px] text-left text-sm">
                    <thead className="bg-slate-950/70 text-slate-400">
                      <tr>
                        <th className="px-5 py-4">Shop</th>
                        <th className="px-5 py-4">Owner ID</th>
                        <th className="px-5 py-4">Plan</th>
                        <th className="px-5 py-4">Status</th>
                        <th className="px-5 py-4">Expiry</th>
                        <th className="px-5 py-4">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {filteredShops.map((shop) => {
                        const subscription = shop.subscription;
                        const status = subscription?.status || "unassigned";
                        const planName =
                          subscription?.planId?.name || "No plan assigned";

                        return (
                          <tr key={shop._id} className="hover:bg-slate-800/30">
                            <td className="px-5 py-4">
                              <button
                                type="button"
                                onClick={() => setDetailsShop(shop)}
                                className="text-left font-semibold text-indigo-300 hover:text-indigo-200 hover:underline"
                              >
                                {shop.name || "Unnamed shop"}
                              </button>
                              <p className="mt-1 text-xs text-slate-500">
                                {shop.slug || shop._id}
                              </p>
                            </td>
                            <td className="px-5 py-4">
                              <p className="text-sm text-slate-200">
                                {shop.createdBy?.name || "Owner unavailable"}
                              </p>
                              <p className="mt-1 text-xs text-slate-400">
                                {shop.createdBy?.email || "Email unavailable"}
                              </p>
                            </td>
                            <td className="px-5 py-4">
                              <p>{planName}</p>
                              <p className="mt-1 text-xs text-slate-500">
                                {subscription?.billingCycle || "—"}
                              </p>
                            </td>
                            <td className="px-5 py-4">
                              <span
                                className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusStyle(status)}`}
                              >
                                {status.replace("_", " ")}
                              </span>
                            </td>
                            <td className="px-5 py-4 text-slate-300">
                              {formatDate(subscription?.currentPeriodEnd)}
                            </td>
                            <td className="px-5 py-4">
                              <div className="flex flex-wrap gap-2">
                                <button
                                  onClick={() => openSubscriptionEditor(shop)}
                                  className={`${buttonClass} bg-indigo-600 hover:bg-indigo-500`}
                                >
                                  {subscription ? "Edit" : "Assign plan"}
                                </button>
                                {subscription && status !== "active" && (
                                  <button
                                    disabled={saving}
                                    onClick={() =>
                                      changeSubscriptionStatus(shop, "active")
                                    }
                                    className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`}
                                  >
                                    Activate
                                  </button>
                                )}
                                {subscription && status === "active" && (
                                  <button
                                    disabled={saving}
                                    onClick={() =>
                                      changeSubscriptionStatus(shop, "suspended")
                                    }
                                    className={`${buttonClass} bg-amber-700 hover:bg-amber-600`}
                                  >
                                    Suspend
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}

                      {filteredShops.length === 0 && (
                        <tr>
                          <td
                            colSpan="6"
                            className="px-5 py-12 text-center text-slate-400"
                          >
                            {shops.length
                              ? "No shops match your search."
                              : "No shops found yet."}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="border-t border-slate-800 px-5 py-3 text-xs text-slate-500">
                  Showing {filteredShops.length} of {shops.length} shops
                </div>
              </section>
            )}

            {activeTab === "plans" && (
              <section className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold">
                      Subscription Plans
                    </h2>
                    <p className="mt-1 text-sm text-slate-400">
                      Configure pricing, limits and features.
                    </p>
                  </div>
                  <button
                    onClick={startNewPlan}
                    className={`${buttonClass} bg-indigo-600 hover:bg-indigo-500`}
                  >
                    + Create Plan
                  </button>
                </div>

                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {plans.map((plan) => (
                    <article
                      key={plan._id}
                      className="rounded-2xl border border-slate-800 bg-slate-900 p-5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-lg font-semibold">
                            {plan.name}
                          </h3>
                          <p className="mt-1 text-xs text-slate-500">
                            {plan.code}
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs ${plan.isActive
                            ? "bg-emerald-500/10 text-emerald-400"
                            : "bg-slate-700 text-slate-300"
                            }`}
                        >
                          {plan.isActive ? "Active" : "Inactive"}
                        </span>
                      </div>

                      <p className="mt-5 text-2xl font-bold">
                        ₹{Number(plan.monthlyPrice || 0).toLocaleString("en-IN")}
                        <span className="text-sm font-normal text-slate-400">
                          /month
                        </span>
                      </p>
                      <p className="mt-1 text-sm text-slate-400">
                        ₹{Number(plan.yearlyPrice || 0).toLocaleString("en-IN")}
                        /year
                      </p>

                      <p className="mt-4 text-sm text-slate-300">
                        {plan.description || "No description provided."}
                      </p>

                      <div className="mt-4 space-y-1 text-sm text-slate-400">
                        <p>Products: {plan.limits?.products ?? "—"}</p>
                        <p>Customers: {plan.limits?.customers ?? "—"}</p>
                        <p>Staff: {plan.limits?.staff ?? "—"}</p>
                      </div>

                      <ul className="mt-4 space-y-1 text-sm text-slate-300">
                        {(plan.features || []).map((feature, index) => (
                          <li key={`${plan._id}-${index}`}>
                            <span className="mr-2 text-emerald-400">✓</span>
                            {feature}
                          </li>
                        ))}
                      </ul>

                      <button
                        onClick={() => startEditPlan(plan)}
                        className={`${buttonClass} mt-5 w-full border border-slate-700 hover:bg-slate-800`}
                      >
                        Edit Plan
                      </button>
                    </article>
                  ))}

                  {plans.length === 0 && (
                    <p className="text-sm text-slate-400">
                      No plans have been created yet.
                    </p>
                  )}
                </div>

                {(editingPlanId || planForm !== emptyPlan) && (
                  <form
                    onSubmit={savePlan}
                    className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-lg font-semibold">
                        {editingPlanId ? "Edit Plan" : "Create Plan"}
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPlanId(null);
                          setPlanForm({ ...emptyPlan });
                        }}
                        className="text-sm text-slate-400 hover:text-white"
                      >
                        Close
                      </button>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="text-sm text-slate-300">
                        Plan name
                        <input
                          required
                          minLength={2}
                          maxLength={80}
                          className={`${inputClass} mt-1`}
                          value={planForm.name}
                          onChange={(e) =>
                            setPlanForm({ ...planForm, name: e.target.value })
                          }
                        />
                      </label>

                      <label className="text-sm text-slate-300">
                        Plan code
                        <input
                          required
                          minLength={2}
                          maxLength={40}
                          pattern="[A-Za-z0-9_-]+"
                          placeholder="STARTER"
                          className={`${inputClass} mt-1`}
                          value={planForm.code}
                          onChange={(e) =>
                            setPlanForm({ ...planForm, code: e.target.value })
                          }
                        />
                      </label>

                      <label className="text-sm text-slate-300">
                        Monthly price (₹)
                        <input
                          required
                          type="number"
                          min="0"
                          step="0.01"
                          className={`${inputClass} mt-1`}
                          value={planForm.monthlyPrice}
                          onChange={(e) =>
                            setPlanForm({
                              ...planForm,
                              monthlyPrice: e.target.value,
                            })
                          }
                        />
                      </label>

                      <label className="text-sm text-slate-300">
                        Yearly price (₹)
                        <input
                          required
                          type="number"
                          min="0"
                          step="0.01"
                          className={`${inputClass} mt-1`}
                          value={planForm.yearlyPrice}
                          onChange={(e) =>
                            setPlanForm({
                              ...planForm,
                              yearlyPrice: e.target.value,
                            })
                          }
                        />
                      </label>

                      <label className="text-sm text-slate-300 sm:col-span-2">
                        Description
                        <textarea
                          maxLength={500}
                          rows={2}
                          className={`${inputClass} mt-1`}
                          value={planForm.description}
                          onChange={(e) =>
                            setPlanForm({
                              ...planForm,
                              description: e.target.value,
                            })
                          }
                        />
                      </label>

                      {[
                        ["products", "Product limit"],
                        ["customers", "Customer limit"],
                        ["staff", "Staff limit"],
                      ].map(([key, label]) => (
                        <label key={key} className="text-sm text-slate-300">
                          {label}
                          <input
                            required
                            type="number"
                            min="-1"
                            step="1"
                            className={`${inputClass} mt-1`}
                            value={planForm[key]}
                            onChange={(e) =>
                              setPlanForm({
                                ...planForm,
                                [key]: e.target.value,
                              })
                            }
                          />
                          <span className="mt-1 block text-xs text-slate-500">
                            Use -1 for unlimited, if supported by your app.
                          </span>
                        </label>
                      ))}

                      <label className="text-sm text-slate-300">
                        Sort order
                        <input
                          type="number"
                          className={`${inputClass} mt-1`}
                          value={planForm.sortOrder}
                          onChange={(e) =>
                            setPlanForm({
                              ...planForm,
                              sortOrder: e.target.value,
                            })
                          }
                        />
                      </label>

                      <label className="flex items-center gap-2 self-center text-sm text-slate-300">
                        <input
                          type="checkbox"
                          checked={planForm.isActive}
                          onChange={(e) =>
                            setPlanForm({
                              ...planForm,
                              isActive: e.target.checked,
                            })
                          }
                        />
                        Plan active and available for assignment
                      </label>

                      <label className="text-sm text-slate-300 sm:col-span-2">
                        Features (one per line)
                        <textarea
                          rows={5}
                          className={`${inputClass} mt-1`}
                          placeholder={"Inventory management\nCustomer accounts\nPayment reminders"}
                          value={planForm.features}
                          onChange={(e) =>
                            setPlanForm({
                              ...planForm,
                              features: e.target.value,
                            })
                          }
                        />
                      </label>
                    </div>

                    <button
                      disabled={saving}
                      type="submit"
                      className={`${buttonClass} bg-indigo-600 px-5 hover:bg-indigo-500`}
                    >
                      {saving
                        ? "Saving..."
                        : editingPlanId
                          ? "Save Changes"
                          : "Create Plan"}
                    </button>
                  </form>
                )}
              </section>
            )}
          </>
        )}
      </main>

      {selectedShop && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4">
          <form
            onSubmit={saveSubscription}
            className="my-8 max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-6"
          >
            <div>
              <h2 className="text-xl font-bold">
                Manage Subscription
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Shop: {selectedShop.name}
              </p>
            </div>

            <label className="block text-sm text-slate-300">
              Subscription plan
              <select
                required
                className={`${inputClass} mt-1`}
                value={subscriptionForm.planId}
                onChange={(e) =>
                  setSubscriptionForm({
                    ...subscriptionForm,
                    planId: e.target.value,
                  })
                }
              >
                <option value="">Select a plan</option>
                {plans
                  .filter((plan) => plan.isActive)
                  .map((plan) => (
                    <option key={plan._id} value={plan._id}>
                      {plan.name} — ₹{plan.monthlyPrice}/month
                    </option>
                  ))}
              </select>
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm text-slate-300">
                Status
                <select
                  className={`${inputClass} mt-1`}
                  value={subscriptionForm.status}
                  onChange={(e) =>
                    setSubscriptionForm({
                      ...subscriptionForm,
                      status: e.target.value,
                    })
                  }
                >
                  {["trialing", "active", "past_due", "suspended", "cancelled"].map(
                    (status) => (
                      <option key={status} value={status}>
                        {status.replace("_", " ")}
                      </option>
                    )
                  )}
                </select>
              </label>

              <label className="text-sm text-slate-300">
                Billing cycle
                <select
                  className={`${inputClass} mt-1`}
                  value={subscriptionForm.billingCycle}
                  onChange={(e) =>
                    setSubscriptionForm({
                      ...subscriptionForm,
                      billingCycle: e.target.value,
                    })
                  }
                >
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                </select>
              </label>

              <label className="text-sm text-slate-300">
                Subscription expiry
                <input
                  type="date"
                  className={`${inputClass} mt-1`}
                  value={subscriptionForm.currentPeriodEnd}
                  onChange={(e) =>
                    setSubscriptionForm({
                      ...subscriptionForm,
                      currentPeriodEnd: e.target.value,
                    })
                  }
                />
              </label>

              <label className="text-sm text-slate-300">
                Trial end date
                <input
                  type="date"
                  className={`${inputClass} mt-1`}
                  value={subscriptionForm.trialEndsAt}
                  onChange={(e) =>
                    setSubscriptionForm({
                      ...subscriptionForm,
                      trialEndsAt: e.target.value,
                    })
                  }
                />
              </label>
            </div>

            <label className="flex items-center gap-2 text-sm text-slate-300">
              <input
                type="checkbox"
                checked={subscriptionForm.cancelAtPeriodEnd}
                onChange={(e) =>
                  setSubscriptionForm({
                    ...subscriptionForm,
                    cancelAtPeriodEnd: e.target.checked,
                  })
                }
              />
              Cancel at the end of the current billing period
            </label>

            <label className="block text-sm text-slate-300">
              Admin notes
              <textarea
                rows={3}
                maxLength={1000}
                className={`${inputClass} mt-1`}
                value={subscriptionForm.notes}
                onChange={(e) =>
                  setSubscriptionForm({
                    ...subscriptionForm,
                    notes: e.target.value,
                  })
                }
                placeholder="Optional reason for assigning or changing this subscription"
              />
            </label>

            <div className="flex flex-wrap justify-end gap-3 border-t border-slate-800 pt-4">
              <button
                type="button"
                disabled={saving}
                onClick={() => setSelectedShop(null)}
                className={`${buttonClass} border border-slate-700 hover:bg-slate-800`}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className={`${buttonClass} bg-indigo-600 hover:bg-indigo-500`}
              >
                {saving ? "Saving..." : "Save Subscription"}
              </button>
            </div>
          </form>
        </div>
      )}

      {detailsShop && (
        <div className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-black/70 p-4">
          <section className="my-6 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold tracking-widest text-indigo-400">
                  SHOPFLOW / SHOP DETAILS
                </p>
                <h2 className="mt-2 text-2xl font-bold">
                  {detailsShop.name || "Unnamed shop"}
                </h2>
                <p className="mt-1 text-sm text-slate-400">
                  Shop account information
                </p>
              </div>

              <button
                type="button"
                onClick={() => setDetailsShop(null)}
                className="rounded-lg border border-slate-700 px-3 py-2 text-sm hover:bg-slate-800"
              >
                Close
              </button>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                <p className="text-xs text-slate-400">Shop name</p>
                <p className="mt-2 font-medium">
                  {detailsShop.name || "Not available"}
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                <p className="text-xs text-slate-400">Shop slug</p>
                <p className="mt-2 break-all font-medium">
                  {detailsShop.slug || "Not available"}
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                <p className="text-xs text-slate-400">Shop ID</p>
                <p className="mt-2 break-all text-sm">
                  {String(detailsShop._id || "Not available")}
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                <p className="text-xs text-slate-400">Owner ID</p>
                <p className="mt-2 break-all text-sm">
                  {String(detailsShop.ownerId || "Not available")}
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                <p className="text-xs text-slate-400">Registered on</p>
                <p className="mt-2 font-medium">
                  {formatDate(detailsShop.createdAt)}
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                <p className="text-xs text-slate-400">Subscription status</p>
                <p className="mt-2">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusStyle(
                      detailsShop.subscription?.status || "unassigned"
                    )}`}
                  >
                    {(detailsShop.subscription?.status || "unassigned").replace(
                      "_",
                      " "
                    )}
                  </span>
                </p>
              </div>


              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                <p className="text-xs text-slate-400">Owner name</p>
                <p className="mt-2 font-medium">
                  {detailsShop.createdBy?.name || "Not available"}
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                <p className="text-xs text-slate-400">Registered email</p>
                <p className="mt-2 break-all font-medium">
                  {detailsShop.createdBy?.email || "Not available"}
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                <p className="text-xs text-slate-400">Shop phone</p>
                <p className="mt-2 font-medium">
                  {detailsShop.phone || "Not provided"}
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                <p className="text-xs text-slate-400">Shop address</p>
                <p className="mt-2 font-medium">
                  {detailsShop.address || "Not provided"}
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                <p className="text-xs text-slate-400">Business category</p>
                <p className="mt-2 font-medium capitalize">
                  {detailsShop.category || "Not available"}
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                <p className="text-xs text-slate-400">Owner account created</p>
                <p className="mt-2 font-medium">
                  {formatDate(detailsShop.createdBy?.createdAt)}
                </p>
              </div>
            </div>

            <div className="mt-6 rounded-xl border border-slate-800 p-4">
              <h3 className="font-semibold">Subscription details</h3>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-slate-400">Current plan</p>
                  <p className="mt-1">
                    {detailsShop.subscription?.planId?.name ||
                      "No plan assigned"}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-400">Plan code</p>
                  <p className="mt-1">
                    {detailsShop.subscription?.planId?.code || "—"}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-400">Billing cycle</p>
                  <p className="mt-1">
                    {detailsShop.subscription?.billingCycle || "Not set"}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-400">Subscription expiry</p>
                  <p className="mt-1">
                    {formatDate(
                      detailsShop.subscription?.currentPeriodEnd
                    )}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-400">Trial end date</p>
                  <p className="mt-1">
                    {formatDate(detailsShop.subscription?.trialEndsAt)}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-400">
                    Cancel at period end
                  </p>
                  <p className="mt-1">
                    {detailsShop.subscription?.cancelAtPeriodEnd
                      ? "Yes"
                      : "No"}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setDetailsShop(null);
                  openSubscriptionEditor(detailsShop);
                }}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium hover:bg-indigo-500"
              >
                Manage Subscription
              </button>

              <button
                type="button"
                onClick={() => setDetailsShop(null)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800"
              >
                Close
              </button>
            </div>
          </section>
        </div>
      )}

    </div>
  );
}
