
import api from "./api";
import { unwrapObject } from "./apiHelpers";


export async function loginUser(credentials) {
  const response = await api.post("/auth/login", credentials);
  return response.data;
}


export async function registerUser(userData) {
  const response = await api.post("/auth/register", userData);
  return unwrapObject(response, ["user", "result", "data"]);
}

// export async function getCurrentUser() {
//   const response = await api.get("/auth/me");
//   return unwrapObject(response, ["user", "result", "data"]);
// }

export async function getCurrentUser() {
  const response = await api.get("/auth/me");
  const payload = response.data;

  // Support responses shaped as { user: {...} }
  if (payload?.user) {
    return { user: payload.user };
  }

  // Support responses shaped as { data: { user: {...} } }
  if (payload?.data?.user) {
    return { user: payload.data.user };
  }

  // Support APIs that return the user object directly.
  if (payload?._id || payload?.id || payload?.email) {
    return { user: payload };
  }

  return { user: null };
}

export async function logoutUser() {
  return api.post("/auth/logout");
}
