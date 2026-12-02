
import { useCallback, useEffect, useState } from "react";
import { useShop } from "../auth/ShopContext";
import {
  getReminderSettings,
  updateReminderSettings,
} from "../api/reminderApi";
import { getErrorMessage } from "../api/apiHelpers";

const DEFAULT_SETTINGS = {
  automaticReminders: false,
  advanceDays: [3, 1],
  sendDueDateReminder: true,
  overdueDays: [1, 3, 7],
  templateName: "",
  languageCode: "en_US",
};

function normalizeSettings(data = {}) {
  return {
    ...DEFAULT_SETTINGS,
    ...data,
    advanceDays: Array.isArray(data.advanceDays)
      ? data.advanceDays.map(Number)
      : DEFAULT_SETTINGS.advanceDays,
    overdueDays: Array.isArray(data.overdueDays)
      ? data.overdueDays.map(Number)
      : DEFAULT_SETTINGS.overdueDays,
  };
}

function parseDays(value) {
  if (!value.trim()) return [];

  const days = value
    .split(",")
    .map((item) => Number(item.trim()));

  if (
    days.some(
      (day) => !Number.isInteger(day) || day < 1 || day > 365
    )
  ) {
    throw new Error(
      "Enter whole numbers between 1 and 365, separated by commas."
    );
  }

  return [...new Set(days)].sort((a, b) => a - b);
}

function Field({ label, help, children }) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-gray-700">
        {label}
      </label>
      {children}
      {help && (
        <p className="mt-1 text-xs text-gray-500">{help}</p>
      )}
    </div>
  );
}

const inputClass =
  "w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

export default function ReminderSettings() {
  const { shopId } = useShop();

  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [advanceDaysText, setAdvanceDaysText] = useState("3, 1");
  const [overdueDaysText, setOverdueDaysText] = useState("1, 3, 7");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadSettings = useCallback(async () => {
    if (!shopId) {
      setLoading(false);
      setSettings(DEFAULT_SETTINGS);
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const data = await getReminderSettings(shopId);
      const normalized = normalizeSettings(data);

      setSettings(normalized);
      setAdvanceDaysText(normalized.advanceDays.join(", "));
      setOverdueDaysText(normalized.overdueDays.join(", "));
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          "Unable to load reminder settings."
        )
      );
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  function updateField(field, value) {
    setSettings((current) => ({
      ...current,
      [field]: value,
    }));

    setSuccess("");
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (!shopId) {
      setError("Please select a shop first.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const payload = {
        ...settings,
        advanceDays: parseDays(advanceDaysText),
        overdueDays: parseDays(overdueDaysText),
      };

      if (
        payload.automaticReminders &&
        !payload.templateName.trim()
      ) {
        throw new Error(
          "Enter an approved WhatsApp template name before enabling automatic reminders."
        );
      }

      if (
        !/^[a-z]{2,3}_[A-Z]{2}$/.test(payload.languageCode)
      ) {
        throw new Error(
          "Choose a valid template language code, such as en_US or hi_IN."
        );
      }

      const saved = await updateReminderSettings(
        shopId,
        payload
      );

      const normalized = normalizeSettings(saved);

      setSettings(normalized);
      setAdvanceDaysText(normalized.advanceDays.join(", "));
      setOverdueDaysText(normalized.overdueDays.join(", "));
      setSuccess("Reminder settings saved successfully.");
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to save reminder settings.")
      );
    } finally {
      setSaving(false);
    }
  }

  if (!shopId) {
    return (
      <div className="p-6">
        <h1 className="text-2xl font-bold text-gray-900">
          Reminder Settings
        </h1>
        <p className="mt-2 text-gray-600">
          Select a shop to manage its reminder settings.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="p-6 text-gray-500">
        Loading reminder settings...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          Reminder Settings
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Configure payment reminders for customers with outstanding dues.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700"
        >
          {success}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-xl border border-gray-200 bg-white p-5 shadow-sm md:p-7"
      >
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              Automatic reminders
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Control whether the reminder scheduler should send payment reminders.
            </p>
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-gray-200 p-4">
            <input
              type="checkbox"
              checked={Boolean(settings.automaticReminders)}
              onChange={(event) =>
                updateField(
                  "automaticReminders",
                  event.target.checked
                )
              }
              className="mt-1 h-4 w-4 accent-blue-600"
            />

            <span>
              <span className="block font-medium text-gray-900">
                Enable automatic reminders
              </span>
              <span className="mt-1 block text-sm text-gray-500">
                The backend scheduler must be running for automatic messages to be sent.
              </span>
            </span>
          </label>

          <Field
            label="Approved WhatsApp template name"
            help="Enter the exact approved template name configured in your Meta WhatsApp Business account."
          >
            <input
              type="text"
              value={settings.templateName || ""}
              onChange={(event) =>
                updateField("templateName", event.target.value)
              }
              placeholder="e.g. payment_due_reminder"
              className={inputClass}
            />
          </Field>

          <Field
            label="Template language"
            help="Use the language code configured for your approved template."
          >
            <select
              value={settings.languageCode || "en_US"}
              onChange={(event) =>
                updateField("languageCode", event.target.value)
              }
              className={inputClass}
            >
              <option value="en_US">English (US) — en_US</option>
              <option value="en_GB">English (UK) — en_GB</option>
              <option value="hi_IN">Hindi (India) — hi_IN</option>
            </select>
          </Field>
        </section>

        <div className="border-t border-gray-200" />

        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              Before the due date
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Choose how many days before a payment is due to send reminders.
            </p>
          </div>

          <Field
            label="Advance reminder days"
            help="Enter days separated by commas. Example: 3, 1 sends reminders 3 days and 1 day before the due date."
          >
            <input
              type="text"
              value={advanceDaysText}
              onChange={(event) =>
                setAdvanceDaysText(event.target.value)
              }
              placeholder="3, 1"
              className={inputClass}
            />
          </Field>

          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-gray-200 p-4">
            <input
              type="checkbox"
              checked={Boolean(settings.sendDueDateReminder)}
              onChange={(event) =>
                updateField(
                  "sendDueDateReminder",
                  event.target.checked
                )
              }
              className="mt-1 h-4 w-4 accent-blue-600"
            />

            <span>
              <span className="block font-medium text-gray-900">
                Send reminder on the due date
              </span>
              <span className="mt-1 block text-sm text-gray-500">
                Send a reminder on the actual payment due date.
              </span>
            </span>
          </label>
        </section>

        <div className="border-t border-gray-200" />

        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              After the due date
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Set follow-up reminders for overdue payments.
            </p>
          </div>

          <Field
            label="Overdue reminder days"
            help="Enter days after the due date. Example: 1, 3, 7."
          >
            <input
              type="text"
              value={overdueDaysText}
              onChange={(event) =>
                setOverdueDaysText(event.target.value)
              }
              placeholder="1, 3, 7"
              className={inputClass}
            />
          </Field>
        </section>

        <div className="flex flex-col-reverse gap-3 border-t border-gray-200 pt-5 sm:flex-row sm:justify-between">
          <button
            type="button"
            onClick={loadSettings}
            disabled={saving}
            className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
          >
            Reset changes
          </button>

          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save settings"}
          </button>
        </div>
      </form>

      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <strong>Important:</strong> Saving these settings does not itself send messages. The backend scheduler, approved WhatsApp template, customer consent, opt-out checks, and duplicate-reminder protection must all be working.
      </div>
    </div>
  );
}
