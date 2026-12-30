import { apiRequest } from "./client.js";

export const conversationsApi = {
  list: () => apiRequest("/conversations"),
  start: (recipientId) => apiRequest("/conversations", {
    method: "POST",
    body: JSON.stringify({ recipientId })
  }),
  messages: (conversationId, { cursor, limit = 50 } = {}) => {
    const query = new URLSearchParams({ limit: String(limit) });
    if (cursor) query.set("cursor", cursor);
    return apiRequest(`/conversations/${encodeURIComponent(conversationId)}/messages?${query}`);
  },
  sendMessage: (conversationId, text) => apiRequest(
    `/conversations/${encodeURIComponent(conversationId)}/messages`,
    {
      method: "POST",
      body: JSON.stringify({ text })
    }
  )
};
