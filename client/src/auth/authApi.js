
import api from "./api";
import { unwrapObject } from "./apiHelpers";

function extractAuthData(response) {
  const data = unwrapObject(response, ["user", "result"]);

  return {
    ...data,
    user: data.user || data,
    shop: data.shop || null,
    memberships: Array.isArray(data.memberships)
      ? data.memberships
      : [],
  };
}



export async function loginUser(credentials) {
  const response = await api.post("/auth/login", credentials);

  return response.data;
}



export async function registerUser(details) {
  const response = await api.post("/auth/register", details);
  return extractAuthData(response);
}

export async function getCurrentUser() {
  const response = await api.get("/auth/me");
  return extractAuthData(response);
}

export async function logoutUser() {
  await api.post("/auth/logout");
}
