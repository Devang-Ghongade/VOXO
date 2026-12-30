import { userRoom } from "./rooms.js";

export function publishConversationSummaries(io, summaries) {
  if (!io || !summaries) return;

  for (const [userId, conversation] of Object.entries(summaries)) {
    if (conversation) {
      io.to(userRoom(userId)).emit("conversation:updated", conversation);
    }
  }
}

export function publishNewMessage(io, result, sourceSocketId) {
  if (!io) return;

  const { message, summaries } = result;
  const recipientRoom = userRoom(message.recipientId);
  const senderRoom = userRoom(message.senderId);

  io.to(recipientRoom).emit("message:new", {
    message,
    conversation: summaries[message.recipientId]
  });

  const senderTarget = io.to(senderRoom);
  if (sourceSocketId) senderTarget.except(sourceSocketId);
  senderTarget.emit("message:new", {
    message,
    conversation: summaries[message.senderId]
  });
}

export function publishMessageStatus(io, message, summaries) {
  if (!io) return;

  const payload = {
    conversationId: message.conversationId,
    messageIds: [message.id],
    status: message.status
  };
  io.to(userRoom(message.senderId)).emit("messages:status", payload);
  io.to(userRoom(message.recipientId)).emit("messages:status", payload);
  publishConversationSummaries(io, summaries);
}

export function publishBulkMessageStatus(io, update) {
  if (!io || !update) return;

  const userIds = Object.keys(update.summaries ?? {});
  const payload = {
    conversationId: update.conversationId,
    messageIds: update.messageIds,
    status: update.status
  };

  for (const userId of userIds) {
    io.to(userRoom(userId)).emit("messages:status", payload);
  }
  publishConversationSummaries(io, update.summaries);
}
