import { createHash } from "node:crypto";
import { setUserOfflineIfDisconnected } from "./presence.js";
import { userRoom } from "./rooms.js";

function fingerprint(token) {
  return createHash("sha256").update(token).digest("hex");
}

export async function disconnectSessionSockets(io, userId, token) {
  if (!io || !token) {
    await setUserOfflineIfDisconnected(io, userId);
    return;
  }

  const sessionFingerprint = fingerprint(token);
  const sockets = await io.in(userRoom(userId)).fetchSockets();
  await Promise.all(
    sockets
      .filter((socket) => socket.data.sessionFingerprint === sessionFingerprint)
      .map((socket) => socket.disconnect(true))
  );
  await setUserOfflineIfDisconnected(io, userId);
}

export { fingerprint as fingerprintSessionToken };
