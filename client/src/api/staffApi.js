
import api from "./api";
import { unwrapList, unwrapObject } from "./apiHelpers";

function path(shopId) {
  if (!shopId) throw new Error("Please select a shop first.");
  return `/shops/${shopId}/staff`;
}

export async function getStaff(shopId, params = {}) {
  const response = await api.get(path(shopId), { params });
  return unwrapList(response, ["staff", "members", "items", "data"]);
}

export async function addStaff(shopId, staffData) {
  const response = await api.post(path(shopId), {
    email: staffData.email,
    role: staffData.role,
  });

  return unwrapObject(response, ["staff", "member", "result", "data"]);
}

export async function updateStaffRole(shopId, membershipId, role) {
  if (!membershipId) throw new Error("Select a staff member.");

  const response = await api.patch(
    `${path(shopId)}/${membershipId}/role`,
    { role }
  );

  return unwrapObject(response, ["staff", "member", "result", "data"]);
}

export async function deactivateStaff(shopId, membershipId) {
  if (!membershipId) throw new Error("Select a staff member.");

  const response = await api.patch(
    `${path(shopId)}/${membershipId}/deactivate`
  );

  return unwrapObject(response, ["staff", "member", "result", "data"]);
}
