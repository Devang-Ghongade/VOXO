import { apiRequest } from "./client.js";

export const authApi = {
  register: (details) => apiRequest("/auth/register", {
    method: "POST",
    body: JSON.stringify(details)
  }),
  login: (credentials) => apiRequest("/auth/login", {
    method: "POST",
    body: JSON.stringify(credentials)
  }),
  logout: () => apiRequest("/auth/logout", { method: "POST" }),
  currentUser: () => apiRequest("/auth/me")
};
