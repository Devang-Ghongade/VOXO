import { apiRequest } from "./client.js";

export const usersApi = {
  search: (query) => apiRequest(`/users/search?q=${encodeURIComponent(query)}`)
};
