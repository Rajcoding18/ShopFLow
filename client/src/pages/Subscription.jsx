
import { useCallback, useEffect, useState } from "react";
import { useShop } from "../auth/ShopContext";
import api from "../api/api";

function unwrap(response) {
  return response?.data?.data ?? response?.data ?? {};
}

function getErrorMessage(error) {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    error?.message ||
    "Something went wrong. Please try again."
  );
}

function formatPrice(value) {
  const amount = Number(value);

  if (!Number.isFinite(amount)) return "Not available";

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(value) {
  if (!value) return "Not set";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not set";

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatLabel(value) {
  if (!value) return "Not available";

  return String(value)
    .replaceAll("_", " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function getCount(value) {
  if (typeof value === "number") return value;

  return value?.used ?? value?.count ?? 0;
}

function UsageCard({ label, usage, limit }) {
  const used = Math.max(0, Number(usage) || 0);
  const parsedLimit = Number(limit);
  const unlimited = parsedLimit === -1;
  const validLimit = Number.isFinite(parsedLimit) && parsedLimit >= 0;

  const percentage =
    validLimit && parsedLimit > 0
      ? Math.min(100, (used / parsedLimit) * 100)
      : parsedLimit === 0 && used > 0
        ? 100
        : 0;

  return (
    <div className="rounded-xl border bg-white p-5">
      <p className="text-sm text-gray-500">{label}</p>

      <p className="mt-2 text-2xl font-bold text-gray-900">
        {used}
        <span className="text-base font-normal text-gray-500">
          {" "}
          / {unlimited ? "Unlimited" : validLimit ? parsedLimit : "—"}
        </span>
      </p>

      {validLimit && (
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-gray-100">
          <div
            className={`h-full rounded-full ${
              percentage >= 90 ? "bg-orange-500" : "bg-blue-600"
            }`}
            style={{ width: `${percentage}%` }}
          />
        </div>
      )}

      <p className="mt-2 text-xs text-gray-500">
        {unlimited
          ? "No plan limit"
          : validLimit
            ? `${Math.max(0, parsedLimit - used)} remaining`
            : "Usage limit not available"}
      </p>
    </div>
  );
}

export default function Subscription() {
  const { shopId } = useShop();

  const [subscription, setSubscription] = useState(null);
  const [usage, setUsage] = useState({});
  const [plans, setPlans] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [planError, setPlanError] = useState("");
  const [actionError, setActionError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [billingCycle, setBillingCycle] = useState("monthly");
  const [activatingPlanId, setActivatingPlanId] = useState(null);

  const loadSubscription = useCallback(async () => {
    if (!shopId) {
      setSubscription(null);
      setUsage({});
      setPlans([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    setPlanError("");

    try {
      const [subscriptionResult, usageResult, plansResult] =
        await Promise.allSettled([
          api.get(`/subscriptions/shops/${shopId}/current`),
          api.get(`/subscriptions/shops/${shopId}/usage`),
          api.get("/subscriptions/plans"),
        ]);

      if (subscriptionResult.status === "fulfilled") {
        const data = unwrap(subscriptionResult.value);

        setSubscription(
          data?.subscription ??
            data?.currentSubscription ??
            (data?._id ? data : null)
        );
      } else {
        setSubscription(null);
        setError(getErrorMessage(subscriptionResult.reason));
      }

      if (usageResult.status === "fulfilled") {
        const data = unwrap(usageResult.value);
        setUsage(data?.usage ?? {});
      } else {
        setUsage({});
        setError((current) =>
          current
            ? `${current} Usage information is unavailable.`
            : "Usage information is unavailable."
        );
      }

      if (plansResult.status === "fulfilled") {
        const data = unwrap(plansResult.value);
        const list = Array.isArray(data)
          ? data
          : data?.plans ?? data?.items ?? [];

        setPlans(list);
      } else {
        setPlans([]);
        setPlanError(getErrorMessage(plansResult.reason));
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  useEffect(() => {
    loadSubscription();
  }, [loadSubscription]);

  async function handleActivatePlan(plan) {
    if (!plan?._id || !shopId) {
      setActionError("A valid shop and plan are required.");
      return;
    }

    if (plan.isActive === false) {
      setActionError("This plan is not currently available.");
      return;
    }

    const price =
      billingCycle === "yearly" ? plan.yearlyPrice : plan.monthlyPrice;

    const confirmed = window.confirm(
      `Activate the ${plan.name} plan for ${formatPrice(price)} ${
        billingCycle === "yearly" ? "per year" : "per month"
      }?\n\nThis is manual development activation. No payment will be collected.`
    );

    if (!confirmed) return;

    setActivatingPlanId(plan._id);
    setActionError("");
    setSuccessMessage("");

    const start = new Date();
    const end = new Date(start);

    if (billingCycle === "yearly") {
      end.setFullYear(end.getFullYear() + 1);
    } else {
      end.setMonth(end.getMonth() + 1);
    }

    try {
      await api.post(`/subscriptions/shops/${shopId}/assign`, {
        planId: plan._id,
        status: "active",
        billingCycle,
        currentPeriodEnd: end.toISOString(),
        trialEndsAt: null,
        cancelAtPeriodEnd: false,
      });

      setSuccessMessage(
        `${plan.name} has been activated for this shop.`
      );

      await loadSubscription();
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setActivatingPlanId(null);
    }
  }

  if (loading) {
    return (
      <div className="p-6 text-gray-500">
        Loading subscription information...
      </div>
    );
  }

  if (!shopId) {
    return (
      <div className="rounded-xl border bg-white p-6">
        Select a shop to view its subscription.
      </div>
    );
  }

  const currentPlan =
    subscription?.planId && typeof subscription.planId === "object"
      ? subscription.planId
      : subscription?.plan ?? null;

  const limits = currentPlan?.limits ?? {};
  const features = Array.isArray(currentPlan?.features)
    ? currentPlan.features
    : [];

  const productUsage = getCount(usage.products);
  const customerUsage = getCount(usage.customers);
  const staffUsage = getCount(usage.staff);

  const productLimit = limits.products;
  const customerLimit = limits.customers;
  const staffLimit = limits.staff;

  const status = subscription?.status ?? "No subscription";
  const statusColor =
    status === "active" || status === "trialing"
      ? "bg-green-100 text-green-700"
      : status === "past_due" || status === "suspended"
        ? "bg-orange-100 text-orange-700"
        : "bg-gray-100 text-gray-700";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Subscription & Plans
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage your shop's subscription, features, and usage.
          </p>
        </div>

        <button
          type="button"
          onClick={loadSubscription}
          className="rounded-lg border bg-white px-4 py-2 text-sm font-medium hover:bg-gray-50"
        >
          Refresh
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {actionError}
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700"
        >
          {successMessage}
        </div>
      )}

      <section className="rounded-xl border bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-gray-500">Current plan</p>
            <h2 className="mt-1 text-2xl font-bold text-gray-900">
              {currentPlan?.name ?? "No plan assigned"}
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              {currentPlan?.description ||
                "Choose a plan below to activate a subscription for this shop."}
            </p>
          </div>

          <span
            className={`rounded-full px-3 py-1 text-sm font-medium ${statusColor}`}
          >
            {formatLabel(status)}
          </span>
        </div>

        <div className="mt-6 grid gap-4 border-t pt-5 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <p className="text-sm text-gray-500">Billing cycle</p>
            <p className="mt-1 font-semibold">
              {formatLabel(subscription?.billingCycle)}
            </p>
          </div>

          <div>
            <p className="text-sm text-gray-500">Period starts</p>
            <p className="mt-1 font-semibold">
              {formatDate(subscription?.currentPeriodStart)}
            </p>
          </div>

          <div>
            <p className="text-sm text-gray-500">Period ends</p>
            <p className="mt-1 font-semibold">
              {formatDate(subscription?.currentPeriodEnd)}
            </p>
          </div>

          {subscription?.trialEndsAt && (
            <div>
              <p className="text-sm text-gray-500">Trial ends</p>
              <p className="mt-1 font-semibold">
                {formatDate(subscription.trialEndsAt)}
              </p>
            </div>
          )}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-lg font-semibold text-gray-900">
          Plan usage
        </h2>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <UsageCard
            label="Products"
            usage={productUsage}
            limit={productLimit}
          />
          <UsageCard
            label="Customers"
            usage={customerUsage}
            limit={customerLimit}
          />
          <UsageCard
            label="Staff"
            usage={staffUsage}
            limit={staffLimit}
          />
        </div>
      </section>

      <section className="rounded-xl border bg-white p-5">
        <h2 className="text-lg font-semibold text-gray-900">
          Features included in your plan
        </h2>

        {features.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {features.map((feature) => (
              <span
                key={feature}
                className="rounded-full bg-blue-50 px-3 py-1.5 text-sm text-blue-700"
              >
                {formatLabel(feature)}
              </span>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm text-gray-500">
            No feature list is available for the current plan.
          </p>
        )}
      </section>

      <section>
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-gray-900">
            Available plans
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Choose the plan and billing cycle that suit your shop.
          </p>
        </div>

        <div className="mb-5">
          <label
            htmlFor="billingCycle"
            className="mb-2 block text-sm font-medium text-gray-700"
          >
            Billing cycle
          </label>

          <select
            id="billingCycle"
            value={billingCycle}
            onChange={(event) => setBillingCycle(event.target.value)}
            className="rounded-lg border bg-white px-3 py-2"
          >
            <option value="monthly">Monthly</option>
            <option value="yearly">Yearly</option>
          </select>
        </div>

        {planError && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-orange-200 bg-orange-50 p-3 text-sm text-orange-700"
          >
            {planError}
          </div>
        )}

        {plans.length === 0 ? (
          <div className="rounded-xl border bg-white p-6 text-sm text-gray-500">
            No active plans were returned by the API. Check that your
            database contains active SubscriptionPlan records.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {plans.map((plan) => {
              const isCurrent =
                currentPlan?._id === plan._id ||
                (currentPlan?.code &&
                  currentPlan.code === plan.code);

              const price =
                billingCycle === "yearly"
                  ? plan.yearlyPrice
                  : plan.monthlyPrice;

              return (
                <article
                  key={plan._id ?? plan.code ?? plan.name}
                  className={`rounded-xl border bg-white p-5 ${
                    isCurrent ? "border-blue-500 ring-1 ring-blue-200" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-lg font-bold text-gray-900">
                      {plan.name}
                    </h3>

                    {isCurrent && (
                      <span className="rounded-full bg-green-100 px-2 py-1 text-xs font-medium text-green-700">
                        Current
                      </span>
                    )}
                  </div>

                  <p className="mt-2 min-h-10 text-sm text-gray-500">
                    {plan.description || "ShopFlow subscription plan"}
                  </p>

                  <p className="mt-4 text-2xl font-bold text-gray-900">
                    {formatPrice(price)}
                    <span className="text-sm font-normal text-gray-500">
                      {billingCycle === "yearly" ? " / year" : " / month"}
                    </span>
                  </p>

                  <div className="mt-4 space-y-2 border-t pt-4 text-sm">
                    {["products", "customers", "staff"].map((key) => {
                      const value = plan.limits?.[key];

                      return (
                        <div
                          key={key}
                          className="flex justify-between gap-3"
                        >
                          <span className="text-gray-500">
                            {formatLabel(key)}
                          </span>
                          <span className="font-medium text-gray-800">
                            {value === -1
                              ? "Unlimited"
                              : value ?? "Not specified"}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {Array.isArray(plan.features) &&
                    plan.features.length > 0 && (
                      <div className="mt-4">
                        <p className="mb-2 text-sm font-medium text-gray-700">
                          Included features
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {plan.features.map((feature) => (
                            <span
                              key={feature}
                              className="rounded-md bg-gray-100 px-2 py-1 text-xs text-gray-600"
                            >
                              {formatLabel(feature)}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                  <button
                    type="button"
                    disabled={
                      isCurrent ||
                      activatingPlanId !== null ||
                      plan.isActive === false
                    }
                    onClick={() => handleActivatePlan(plan)}
                    className="mt-5 w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300"
                  >
                    {activatingPlanId === plan._id
                      ? "Activating..."
                      : isCurrent
                        ? "Current plan"
                        : "Activate plan"}
                  </button>
                </article>
              );
            })}
          </div>
        )}

        <p className="mt-4 text-xs text-gray-500">
          Development mode: activating a plan here does not collect payment.
        </p>
      </section>
    </div>
  );
}
