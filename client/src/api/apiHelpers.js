
export function getErrorMessage(
  error,
  fallback = "Something went wrong. Please try again."
) {
  const data = error?.response?.data;

  if (data?.message) return data.message;
  if (data?.error) return data.error;

  if (Array.isArray(data?.errors) && data.errors.length) {
    return data.errors
      .map((item) =>
        typeof item === "string"
          ? item
          : item?.message || item?.msg || "Invalid input"
      )
      .join(", ");
  }

  if (error?.code === "ERR_NETWORK") {
    return "Cannot connect to the server. Check the backend and API URL.";
  }

  if (error?.response?.status === 401) {
    return "Your session may have expired. Please sign in again.";
  }

  if (error?.response?.status === 403) {
    return "You do not have permission to perform this action.";
  }

  if (error?.response?.status === 404) {
    return "The requested resource or API endpoint was not found.";
  }

  if (error?.response?.status >= 500) {
    return "Server error. Please try again later.";
  }

  return fallback;
}

export function unwrapList(response, collectionKeys = []) {
  const payload = response?.data ?? response;

  if (Array.isArray(payload)) return payload;

  for (const key of collectionKeys) {
    if (Array.isArray(payload?.[key])) return payload[key];

    if (Array.isArray(payload?.data?.[key])) {
      return payload.data[key];
    }
  }

  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.results)) return payload.results;

  return [];
}

export function unwrapObject(response, objectKeys = []) {
  const payload = response?.data ?? response;

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return {};
  }

  for (const key of objectKeys) {
    if (payload[key] && typeof payload[key] === "object") {
      return payload[key];
    }

    if (payload.data?.[key] && typeof payload.data[key] === "object") {
      return payload.data[key];
    }
  }

  if (payload.data && typeof payload.data === "object") {
    return payload.data;
  }

  return payload;
}

export function toNumber(value, fallback = 0) {
  if (value === null || value === undefined || value === "") {
    return fallback;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

export function formatCurrency(value, currency = "INR", locale = "en-IN") {
  const amount = toNumber(value);

  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function formatDateTime(value, locale = "en-IN") {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}
