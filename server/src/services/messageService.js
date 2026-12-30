import mongoose from "mongoose";
import { Conversation } from "../models/Conversation.js";
import { Message } from "../models/Message.js";
import { ApiError } from "../utils/ApiError.js";
import {
  getConversationSummaries,
  requireConversationMember
} from "./conversationService.js";

function idOf(value) {
  return value?._id?.toString() ?? value?.toString();
}

export function serializeMessage(message) {
  return {
    id: idOf(message),
    conversationId: idOf(message.conversationId),
    senderId: idOf(message.senderId),
    recipientId: idOf(message.recipientId),
    text: message.text,
    status: message.status,
    deliveredAt: message.deliveredAt,
    readAt: message.readAt,
    createdAt: message.createdAt,
    updatedAt: message.updatedAt
  };
}

export async function sendMessage(conversationId, senderId, text) {
  const conversation = await requireConversationMember(conversationId, senderId);
  const recipientId = conversation.participants
    .map(idOf)
    .find((participantId) => participantId !== senderId.toString());

  if (!recipientId) {
    throw new ApiError(404, "Conversation not found");
  }

  const message = await Message.create({
    conversationId,
    senderId,
    recipientId,
    text
  });

  let updatedConversation;
  try {
    const createdAt = message.createdAt;
    const isNewerMessage = {
      $or: [
        { $eq: [{ $ifNull: ["$lastMessage", null] }, null] },
        { $gt: [{ $literal: createdAt }, "$lastMessage.createdAt"] },
        {
          $and: [
            { $eq: [{ $literal: createdAt }, "$lastMessage.createdAt"] },
            { $gt: [{ $literal: message._id }, "$lastMessage.messageId"] }
          ]
        }
      ]
    };

    updatedConversation = await Conversation.findOneAndUpdate(
      { _id: conversationId, participants: senderId },
      [{
        $set: {
          [`unreadCounts.${recipientId}`]: {
            $add: [{ $ifNull: [`$unreadCounts.${recipientId}`, 0] }, 1]
          },
          lastMessage: {
            $cond: [
              isNewerMessage,
              {
                $literal: {
                  messageId: message._id,
                  senderId: message.senderId,
                  text: message.text,
                  status: message.status,
                  createdAt
                }
              },
              "$lastMessage"
            ]
          },
          updatedAt: {
            $cond: [isNewerMessage, { $literal: createdAt }, "$updatedAt"]
          }
        }
      }],
      { returnDocument: "after", updatePipeline: true }
    );
  } catch (error) {
    await Message.deleteOne({ _id: message._id });
    throw error;
  }

  if (!updatedConversation) {
    await Message.deleteOne({ _id: message._id });
    throw new ApiError(404, "Conversation not found");
  }

  const summaries = await getConversationSummaries(updatedConversation);
  return {
    message: serializeMessage(message),
    summaries
  };
}

export async function getMessages(conversationId, userId, { cursor, limit }) {
  let conversation = await requireConversationMember(conversationId, userId);

  const query = { conversationId };
  if (cursor) {
    query._id = { $lt: new mongoose.Types.ObjectId(cursor) };
  }

  const page = await Message.find(query)
    .sort({ _id: -1 })
    .limit(limit + 1);
  const hasMore = page.length > limit;
  const messages = page.slice(0, limit).reverse();
  const incomingUnread = messages.filter((message) =>
    message.recipientId.toString() === userId.toString() && message.status !== "read"
  );
  let statusUpdate = null;

  if (incomingUnread.length > 0) {
    const messageIds = incomingUnread.map((message) => message._id);
    const readAt = new Date();
    const transaction = await mongoose.startSession();
    let modifiedCount = 0;
    let updatedConversation = conversation;

    try {
      await transaction.withTransaction(async () => {
        modifiedCount = 0;
        updatedConversation = conversation;
        const result = await Message.updateMany(
          {
            _id: { $in: messageIds },
            recipientId: userId,
            status: { $in: ["sent", "delivered"] }
          },
          { $set: { status: "read", readAt } },
          { session: transaction }
        );
        modifiedCount = result.modifiedCount;

        if (modifiedCount === 0) return;

        updatedConversation = await Conversation.findOneAndUpdate(
          { _id: conversationId, participants: userId },
          [{
            $set: {
              [`unreadCounts.${userId}`]: {
                $max: [
                  0,
                  {
                    $subtract: [
                      { $ifNull: [`$unreadCounts.${userId}`, 0] },
                      modifiedCount
                    ]
                  }
                ]
              },
              lastMessage: {
                $cond: [
                  { $in: ["$lastMessage.messageId", messageIds] },
                  { $mergeObjects: ["$lastMessage", { status: "read" }] },
                  "$lastMessage"
                ]
              }
            }
          }],
          { returnDocument: "after", updatePipeline: true, session: transaction }
        );

        if (!updatedConversation) {
          throw new ApiError(404, "Conversation not found");
        }
      });
    } finally {
      await transaction.endSession();
    }

    if (modifiedCount > 0) {
      conversation = updatedConversation;
      const summaries = await getConversationSummaries(updatedConversation);
      statusUpdate = {
        conversationId: conversationId.toString(),
        messageIds: incomingUnread.map((message) => message.id),
        status: "read",
        summaries
      };
    }

    for (const message of incomingUnread) {
      message.status = "read";
      message.readAt = message.readAt ?? readAt;
    }
  }

  return {
    messages: messages.map(serializeMessage),
    hasMore,
    nextCursor: hasMore ? messages[0]._id.toString() : null,
    conversation: (statusUpdate?.summaries ?? await getConversationSummaries(conversation))[userId.toString()],
    statusUpdate
  };
}

export async function updateMessageStatus(conversationId, messageId, userId, status) {
  const conversation = await requireConversationMember(conversationId, userId);
  const message = await Message.findOne({
    _id: messageId,
    conversationId,
    recipientId: userId
  });

  if (!message) {
    throw new ApiError(404, "Message not found");
  }

  if (message.status === "read" || (status === "delivered" && message.status !== "sent")) {
    return {
      changed: false,
      message: serializeMessage(message)
    };
  }

  const update = status === "read"
    ? { status, readAt: new Date(), deliveredAt: message.deliveredAt ?? new Date() }
    : { status, deliveredAt: new Date() };
  const transaction = await mongoose.startSession();
  let updatedMessage;
  let updatedConversation;
  let changed = false;

  try {
    await transaction.withTransaction(async () => {
      changed = false;
      updatedMessage = await Message.findOneAndUpdate(
        {
          _id: messageId,
          conversationId,
          recipientId: userId,
          status: status === "read" ? { $in: ["sent", "delivered"] } : "sent"
        },
        { $set: update },
        { returnDocument: "after", session: transaction }
      );

      if (!updatedMessage) {
        updatedMessage = await Message.findById(messageId).session(transaction);
        if (!updatedMessage) {
          throw new ApiError(404, "Message not found");
        }
        return;
      }

      changed = true;
      const conversationUpdate = {
        lastMessage: {
          $cond: [
            { $eq: ["$lastMessage.messageId", { $literal: updatedMessage._id }] },
            { $mergeObjects: ["$lastMessage", { status: { $literal: status } }] },
            "$lastMessage"
          ]
        }
      };
      if (status === "read") {
        const unreadPath = `unreadCounts.${userId}`;
        conversationUpdate[unreadPath] = {
          $max: [0, { $subtract: [{ $ifNull: [`$${unreadPath}`, 0] }, 1] }]
        };
      }
      updatedConversation = await Conversation.findOneAndUpdate(
        { _id: conversationId, participants: userId },
        [{ $set: conversationUpdate }],
        { returnDocument: "after", updatePipeline: true, session: transaction }
      );

      if (!updatedConversation) {
        throw new ApiError(404, "Conversation not found");
      }
    });
  } finally {
    await transaction.endSession();
  }

  if (!changed) {
    return {
      changed: false,
      message: serializeMessage(updatedMessage)
    };
  }

  const summaries = await getConversationSummaries(updatedConversation);

  return {
    changed: true,
    message: serializeMessage(updatedMessage),
    summaries
  };
}
