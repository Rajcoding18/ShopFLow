
import { useCallback, useEffect, useMemo, useState } from "react";
import { useShop } from "../auth/ShopContext";
import { getWhatsAppMessages } from "../api/whatsappApi";
import { getErrorMessage } from "../api/apiHelpers";

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function getStatusClass(status) {
  const value = String(status || "").toLowerCase();

  if (["delivered", "read", "sent"].includes(value)) {
    return "bg-green-100 text-green-800";
  }

  if (["failed", "undelivered", "error"].includes(value)) {
    return "bg-red-100 text-red-800";
  }

  if (["queued", "pending", "processing"].includes(value)) {
    return "bg-yellow-100 text-yellow-800";
  }

  return "bg-gray-100 text-gray-700";
}


function getMessagePhone(message) {
  return (
    message.recipient ||
    message.customerId?.phone ||
    message.phoneNumber ||
    message.recipientPhone ||
    message.to ||
    message.customerPhone ||
    message.phone ||
    "Unknown number"
  );
}


function getMessageTemplate(message) {
  return (
    message.templateName ||
    message.template ||
    message.template_name ||
    message.messageType ||
    "WhatsApp message"
  );
}

function getMessageStatus(message) {
  return String(message.status || "unknown").toLowerCase();
}

export default function WhatsAppHistory() {
  const { shopId } = useShop();

  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedMessage, setSelectedMessage] = useState(null);

  const loadMessages = useCallback(
    async (isRefresh = false) => {
      if (!shopId) {
        setMessages([]);
        setLoading(false);
        setRefreshing(false);
        return;
      }

      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      try {
        const messages = await getWhatsAppMessages(shopId);

        setMessages(Array.isArray(messages) ? messages : []);
      } catch (err) {
        setError(
          getErrorMessage(err, "Unable to load WhatsApp message history.")
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [shopId]
  );

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  const counts = useMemo(() => {
    return messages.reduce(
      (result, message) => {
        const status = getMessageStatus(message);

        result.total += 1;

        if (status === "sent") result.sent += 1;
        if (status === "delivered") result.delivered += 1;
        if (status === "read") result.read += 1;
        if (status === "failed" || status === "undelivered") {
          result.failed += 1;
        }

        return result;
      },
      { total: 0, sent: 0, delivered: 0, read: 0, failed: 0 }
    );
  }, [messages]);

  const filteredMessages = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    return messages.filter((message) => {
      const status = getMessageStatus(message);

      const matchesStatus =
        statusFilter === "all" || status === statusFilter;

      const searchableText = [
        getMessagePhone(message),
        getMessageTemplate(message),
        status,
        message.message,
        message.lastError,
        message.errorMessage,
        message.providerMessageId,
        message.metaMessageId,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        !searchText || searchableText.includes(searchText);

      return matchesStatus && matchesSearch;
    });
  }, [messages, search, statusFilter]);

  if (!shopId) {
    return (
      <div className="p-6">
        <h1 className="text-2xl font-bold text-gray-900">
          WhatsApp History
        </h1>
        <p className="mt-3 text-gray-600">
          Please select a shop to view its WhatsApp messages.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            WhatsApp History
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            View message statuses and details for your selected shop.
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadMessages(true)}
          disabled={refreshing}
          className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {refreshing ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => loadMessages()}
            className="font-semibold underline"
          >
            Try again
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {[
          { label: "Total messages", value: counts.total },
          { label: "Sent", value: counts.sent },
          { label: "Delivered", value: counts.delivered },
          { label: "Read", value: counts.read },
          { label: "Failed", value: counts.failed },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm"
          >
            <p className="text-sm text-gray-500">{item.label}</p>
            <p className="mt-2 text-2xl font-bold text-gray-900">
              {loading ? "—" : item.value}
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search phone, template, or status..."
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 md:col-span-2"
          />

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
          >
            <option value="all">All statuses</option>
            <option value="sent">Sent</option>
            <option value="delivered">Delivered</option>
            <option value="read">Read</option>
            <option value="failed">Failed</option>
            <option value="pending">Pending</option>
            <option value="queued">Queued</option>
          </select>
        </div>

        {loading ? (
          <div className="py-12 text-center text-gray-500">
            Loading WhatsApp messages...
          </div>
        ) : filteredMessages.length === 0 ? (
          <div className="py-12 text-center">
            <p className="font-medium text-gray-700">
              No WhatsApp messages found.
            </p>
            <p className="mt-1 text-sm text-gray-500">
              Try changing your search or status filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[750px] text-left text-sm">
              <thead className="border-b bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Recipient</th>
                  <th className="px-4 py-3 font-semibold">Template</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Details</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {filteredMessages.map((message, index) => (
                  <tr
                    key={
                      message._id ||
                      message.id ||
                      message.metaMessageId ||
                      index
                    }
                    className="hover:bg-gray-50"
                  >
                    <td className="px-4 py-3 font-medium text-gray-900">
                      {getMessagePhone(message)}
                    </td>

                    <td className="px-4 py-3 text-gray-700">
                      {getMessageTemplate(message)}
                    </td>

                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${getStatusClass(
                          getMessageStatus(message)
                        )}`}
                      >
                        {getMessageStatus(message)}
                      </span>
                    </td>

                    <td className="px-4 py-3 text-gray-600">
                      {formatDate(
                        message.createdAt ||
                        message.sentAt ||
                        message.created_at
                      )}
                    </td>

                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setSelectedMessage(message)}
                        className="font-medium text-blue-600 hover:underline"
                      >
                        View details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && filteredMessages.length > 0 && (
          <p className="mt-4 text-xs text-gray-500">
            Showing {filteredMessages.length} of {messages.length} messages.
          </p>
        )}
      </div>

      {selectedMessage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setSelectedMessage(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="whatsapp-detail-title"
            className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <h2
                id="whatsapp-detail-title"
                className="text-xl font-bold text-gray-900"
              >
                Message Details
              </h2>

              <button
                type="button"
                aria-label="Close details"
                onClick={() => setSelectedMessage(null)}
                className="rounded-md px-2 py-1 text-xl text-gray-500 hover:bg-gray-100"
              >
                ×
              </button>
            </div>

            <dl className="mt-5 space-y-4 text-sm">
              <div>
                <dt className="text-gray-500">Recipient</dt>
                <dd className="mt-1 break-words font-medium">
                  {getMessagePhone(selectedMessage)}
                </dd>
              </div>

              <div>
                <dt className="text-gray-500">Template</dt>
                <dd className="mt-1 break-words font-medium">
                  {getMessageTemplate(selectedMessage)}
                </dd>
              </div>

              <div>
                <dt className="text-gray-500">Status</dt>
                <dd className="mt-1 font-medium">
                  {getMessageStatus(selectedMessage)}
                </dd>
              </div>

              <div>
                <dt className="text-gray-500">Created at</dt>
                <dd className="mt-1">
                  {formatDate(
                    selectedMessage.createdAt ||
                    selectedMessage.sentAt ||
                    selectedMessage.created_at
                  )}
                </dd>
              </div>


              {selectedMessage.sentAt && (
                <div>
                  <dt className="text-gray-500">Sent at</dt>
                  <dd className="mt-1">
                    {formatDate(selectedMessage.sentAt)}
                  </dd>
                </div>
              )}

              {selectedMessage.deliveredAt && (
                <div>
                  <dt className="text-gray-500">Delivered at</dt>
                  <dd className="mt-1">
                    {formatDate(selectedMessage.deliveredAt)}
                  </dd>
                </div>
              )}

              {selectedMessage.readAt && (
                <div>
                  <dt className="text-gray-500">Read at</dt>
                  <dd className="mt-1">
                    {formatDate(selectedMessage.readAt)}
                  </dd>
                </div>
              )}


              <div>
                <dt className="text-gray-500">Message ID</dt>
                <dd className="mt-1 break-all">

                  {selectedMessage.providerMessageId ||
                    selectedMessage.metaMessageId ||
                    selectedMessage.messageId ||
                    selectedMessage._id ||
                    "Not available"}
                </dd>
              </div>

              {(selectedMessage.lastError ||
                selectedMessage.errorMessage ||
                selectedMessage.error) && (
                  <div>
                    <dt className="text-gray-500">Error</dt>
                    <dd className="mt-1 wrap-break-word text-red-700">
                      {selectedMessage.lastError ||
                        selectedMessage.errorMessage ||
                        selectedMessage.error}
                    </dd>
                  </div>
                )}

              {selectedMessage.message && (
                <div>
                  <dt className="text-gray-500">Message content</dt>
                  <dd className="mt-1 whitespace-pre-wrap break-words">
                    {selectedMessage.message}
                  </dd>
                </div>
              )}
            </dl>

            <button
              type="button"
              onClick={() => setSelectedMessage(null)}
              className="mt-6 w-full rounded-lg bg-gray-900 px-4 py-2.5 font-medium text-white hover:bg-gray-800"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
