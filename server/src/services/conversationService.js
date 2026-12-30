import mongoose from "mongoose";
import { Conversation } from "../models/Conversation.js";
import { User } from "../models/User.js";
import { ApiError } from "../utils/ApiError.js";

function getId(value) {
  return value?._id?.toString() ?? value?.toString();
}

function getUnreadCount(unreadCounts, userId) {
  const count = unreadCounts?.get?.(userId) ?? unreadCounts?.[userId] ?? 0;
  return Number.isFinite(count) ? count : 0;
}

function toSummary(conversation, userId, usersById) {
  const id = getId(userId);
  const participantIds = conversation.participants.map(getId);
  const otherId = participantIds.find((participantId) => participantId !== id);
  const participant = usersById.get(otherId);

  if (!participant) return null;

  const lastMessage = conversation.lastMessage;
  return {
    id: getId(conversation),
    participant: {
      id: otherId,
      name: participant.name,
      email: participant.email,
      avatar: participant.avatar,
      online: participant.online,
      lastSeen: participant.lastSeen
    },
    lastMessage: lastMessage ? {
      id: getId(lastMessage.messageId),
      senderId: getId(lastMessage.senderId),
      text: lastMessage.text,
      status: lastMessage.status,
      createdAt: lastMessage.createdAt
    } : null,
    unreadCount: getUnreadCount(conversation.unreadCounts, id),
    createdAt: conversation.createdAt,
    updatedAt: conversation.updatedAt
  };
}

export async function getConversationSummaries(conversation) {
  const participantIds = conversation.participants.map(getId);
  const users = await User.find({ _id: { $in: participantIds } })
    .select("name email avatar online lastSeen")
    .lean();
  const usersById = new Map(users.map((user) => [user._id.toString(), user]));

  return Object.fromEntries(
    participantIds.map((userId) => [userId, toSummary(conversation, userId, usersById)])
  );
}

export async function listConversations(userId) {
  const conversations = await Conversation.find({ participants: userId })
    .sort({ "lastMessage.createdAt": -1, updatedAt: -1 })
    .lean();

  if (conversations.length === 0) return [];

  const participantIds = [...new Set(conversations.flatMap((conversation) => conversation.participants.map(getId)))];
  const users = await User.find({ _id: { $in: participantIds } })
    .select("name email avatar online lastSeen")
    .lean();
  const usersById = new Map(users.map((user) => [user._id.toString(), user]));

  return conversations
    .map((conversation) => toSummary(conversation, userId, usersById))
    .filter(Boolean);
}

export async function requireConversationMember(conversationId, userId) {
  const conversation = await Conversation.findOne({
    _id: conversationId,
    participants: userId
  });

  if (!conversation) {
    throw new ApiError(404, "Conversation not found");
  }

  return conversation;
}

export async function startConversation(userId, recipientId) {
  const recipient = await User.findById(recipientId).select("_id");
  if (!recipient) {
    throw new ApiError(404, "User not found");
  }
  const normalizedRecipientId = recipient._id.toString();
  if (userId.toString() === normalizedRecipientId) {
    throw new ApiError(400, "You cannot start a conversation with yourself");
  }

  const participantIds = [userId.toString(), normalizedRecipientId].sort();
  const participantKey = participantIds.join(":");
  let conversation;
  try {
    conversation = await Conversation.findOneAndUpdate(
      { participantKey },
      {
        $setOnInsert: {
          participantKey,
          participants: participantIds.map((id) => new mongoose.Types.ObjectId(id)),
          unreadCounts: Object.fromEntries(participantIds.map((id) => [id, 0]))
        }
      },
      { returnDocument: "after", upsert: true, setDefaultsOnInsert: true }
    );
  } catch (error) {
    if (error?.code !== 11000) throw error;
    conversation = await Conversation.findOne({ participantKey });
    if (!conversation) throw error;
  }

  const summaries = await getConversationSummaries(conversation);
  return {
    conversation: summaries[userId.toString()],
    summaries
  };
}

