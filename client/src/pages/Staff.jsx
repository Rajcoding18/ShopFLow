import {
  getStaff,
  addStaff,
  updateStaffRole,
  deactivateStaff,
} from "../api/staffApi";

import { useCallback, useEffect, useState } from "react";
import api from "../api/api";
import { useShop } from "../auth/ShopContext";

const ROLES = [
  { value: "manager", label: "Manager" },
  { value: "cashier", label: "Cashier" },
  { value: "inventory_staff", label: "Inventory Staff" },
  { value: "accountant", label: "Accountant" },
];

function getStaffList(response) {
  const data = response?.data?.data ?? response?.data;
  if (Array.isArray(data)) return data;
  return data?.staff ?? data?.memberships ?? data?.items ?? [];
}

function getUser(staff) {
  return typeof staff?.userId === "object" && staff.userId !== null
    ? staff.userId
    : staff?.user ?? {};
}

function getErrorMessage(error) {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    "Something went wrong. Please try again."
  );
}

export default function Staff() {
  const { shopId } = useShop();

  const [staff, setStaff] = useState([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("cashier");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadStaff = useCallback(async () => {
    if (!shopId) {
      setStaff([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await api.get(`/shops/${shopId}/staff`);
      setStaff(getStaffList(response));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  async function handleAddStaff(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!shopId || !email.trim()) {
      setError("Enter the staff member's email address.");
      return;
    }

    setSaving(true);

    try {
      await api.post(`/shops/${shopId}/staff`, {
        email: email.trim().toLowerCase(),
        role,
      });

      setEmail("");
      setRole("cashier");
      setSuccess("Staff member added successfully.");
      await loadStaff();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleRoleChange(member, newRole) {
    if (!shopId || !member?._id || !newRole || newRole === member.role) {
      return;
    }

    const confirmed = window.confirm(
      `Change this staff member's role to ${newRole.replaceAll("_", " ")}?`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setBusyId(member._id);

    try {
      await api.patch(
        `/shops/${shopId}/staff/${member._id}/role`,
        { role: newRole }
      );

      setSuccess("Staff role updated successfully.");
      await loadStaff();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId("");
    }
  }

  async function handleDeactivate(member) {
    if (!shopId || !member?._id) return;

    const user = getUser(member);
    const name = user.name || user.email || "this staff member";

    if (
      !window.confirm(
        `Deactivate ${name}? They may lose access to this shop.`
      )
    ) {
      return;
    }

    setError("");
    setSuccess("");
    setBusyId(member._id);

    try {
      await api.patch(
        `/shops/${shopId}/staff/${member._id}/deactivate`
      );

      setSuccess("Staff member deactivated successfully.");
      await loadStaff();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId("");
    }
  }

  const activeCount = staff.filter((member) => member.isActive !== false).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          Staff Management
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Manage your team and control their shop roles.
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

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border bg-white p-5">
          <p className="text-sm text-gray-500">Total staff memberships</p>
          <p className="mt-2 text-3xl font-bold text-gray-900">
            {staff.length}
          </p>
        </div>

        <div className="rounded-xl border bg-white p-5">
          <p className="text-sm text-gray-500">Active memberships</p>
          <p className="mt-2 text-3xl font-bold text-green-700">
            {activeCount}
          </p>
        </div>
      </div>

      <section className="rounded-xl border bg-white p-5">
        <h2 className="text-lg font-semibold text-gray-900">
          Add a staff member
        </h2>
        <p className="mt-1 text-sm text-gray-500">
          Enter the email address and select the role for this shop.
        </p>

        <form
          onSubmit={handleAddStaff}
          className="mt-4 grid gap-4 sm:grid-cols-3"
        >
          <div className="sm:col-span-1">
            <label
              htmlFor="staffEmail"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Email address
            </label>
            <input
              id="staffEmail"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="staff@example.com"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label
              htmlFor="staffRole"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Role
            </label>
            <select
              id="staffRole"
              value={role}
              onChange={(event) => setRole(event.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500"
            >
              {ROLES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={saving || !shopId}
              className="w-full rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Adding..." : "Add Staff"}
            </button>
          </div>
        </form>

        <p className="mt-3 text-xs text-gray-500">
          The backend must support adding staff by email. If it requires an
          existing registered user, that person must register first.
        </p>
      </section>

      <section className="overflow-hidden rounded-xl border bg-white">
        <div className="border-b p-5">
          <h2 className="text-lg font-semibold text-gray-900">
            Team members
          </h2>
        </div>

        {loading ? (
          <p className="p-6 text-sm text-gray-500">Loading staff...</p>
        ) : !shopId ? (
          <p className="p-6 text-sm text-gray-500">
            Select a shop to manage its staff.
          </p>
        ) : staff.length === 0 ? (
          <p className="p-6 text-sm text-gray-500">
            No staff memberships found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-5 py-3 font-medium">Staff member</th>
                  <th className="px-5 py-3 font-medium">Role</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y">
                {staff.map((member) => {
                  const user = getUser(member);
                  const isActive = member.isActive !== false;
                  const isOwner = member.role === "owner";
                  const isBusy = busyId === member._id;

                  return (
                    <tr key={member._id}>
                      <td className="px-5 py-4">
                        <p className="font-medium text-gray-900">
                          {user.name || "Unnamed user"}
                        </p>
                        <p className="mt-1 text-gray-500">
                          {user.email || "Email unavailable"}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        {isOwner ? (
                          <span className="font-medium text-purple-700">
                            Owner
                          </span>
                        ) : (
                          <select
                            aria-label={`Change role for ${user.email || "staff member"}`}
                            value={member.role || "cashier"}
                            disabled={!isActive || isBusy}
                            onChange={(event) =>
                              handleRoleChange(member, event.target.value)
                            }
                            className="rounded-lg border border-gray-300 px-2 py-1.5 disabled:bg-gray-100"
                          >
                            {ROLES.map((item) => (
                              <option key={item.value} value={item.value}>
                                {item.label}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                            isActive
                              ? "bg-green-100 text-green-700"
                              : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {isActive ? "Active" : "Inactive"}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        {isOwner ? (
                          <span className="text-xs text-gray-400">
                            Protected
                          </span>
                        ) : isActive ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDeactivate(member)}
                            className="font-medium text-red-600 hover:text-red-800 disabled:opacity-50"
                          >
                            {isBusy ? "Saving..." : "Deactivate"}
                          </button>
                        ) : (
                          <span className="text-xs text-gray-400">
                            Inactive
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-xl border bg-gray-50 p-5">
        <h2 className="font-semibold text-gray-900">Role guide</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {[
            ["Manager", "Helps manage daily shop operations."],
            ["Cashier", "Handles sales and customer payments."],
            ["Inventory Staff", "Handles products and stock operations."],
            ["Accountant", "Works with payments and financial reports."],
          ].map(([title, description]) => (
            <div key={title}>
              <p className="text-sm font-medium text-gray-800">{title}</p>
              <p className="mt-1 text-sm text-gray-500">{description}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs text-gray-500">
          Actual access must be enforced by backend permissions, not just
          by what this page displays.
        </p>
      </section>
    </div>
  );
}
