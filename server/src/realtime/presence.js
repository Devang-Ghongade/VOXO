import { Conversation } from "../models/Conversation.js";
import { User } from "../models/User.js";
import { userRoom } from "./rooms.js";

async function broadcastPresence(io, userId, online, lastSeen) {
  const conversations = await Conversation.find({ participants: userId })
    .select("participants")
    .lean();
  const otherIds = new Set(
    conversations
      .flatMap((conversation) => conversation.participants)
      .map((participantId) => participantId.toString())
      .filter((participantId) => participantId !== userId)
  );
  const presence = { userId, online, lastSeen };

  for (const participantId of otherIds) {
    io.to(userRoom(participantId)).emit("presence:update", presence);
  }
}

export async function setUserOnline(io, userId) {
  await User.updateOne({ _id: userId }, { $set: { online: true } });
  await broadcastPresence(io, userId, true, null);
}

export async function setUserOfflineIfDisconnected(io, userId) {
  if (!io) return;
  const activeSockets = await io.in(userRoom(userId)).fetchSockets();
  if (activeSockets.length !== 0) return;

  const lastSeen = new Date();
  const result = await User.updateOne(
    { _id: userId, online: true },
    { $set: { online: false, lastSeen } }
  );
  if (result.modifiedCount > 0) {
    await broadcastPresence(io, userId, false, lastSeen);
  }
}
