import { parse as parseCookie } from "cookie";
import { Server } from "socket.io";
import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";
import { AUTH_COOKIE } from "../utils/authCookie.js";
import {
  conversationEventSchema,
  messageEventSchema,
  messageStatusEventSchema
} from "../validators/conversationSchemas.js";
import { SocketRateLimiter } from "../utils/socketRateLimiter.js";
import { requireConversationMember } from "../services/conversationService.js";
import { sendMessage, updateMessageStatus } from "../services/messageService.js";
import { authenticateSessionToken } from "../services/sessionService.js";
import { publishConversationSummaries, publishMessageStatus, publishNewMessage } from "./publish.js";
import { setUserOfflineIfDisconnected, setUserOnline } from "./presence.js";
import { fingerprintSessionToken } from "./sessionConnections.js";
import { conversationRoom, userRoom } from "./rooms.js";

const EVENT_LIMITS = {
  "message:send": { limit: 30, windowMs: 60_000 },
  "typing:start": { limit: 20, windowMs: 10_000 },
  "typing:stop": { limit: 40, windowMs: 10_000 },
  "message:delivered": { limit: 120, windowMs: 60_000 },
  "message:read": { limit: 120, windowMs: 60_000 },
  "conversation:join": { limit: 60, windowMs: 60_000 },
  "conversation:leave": { limit: 60, windowMs: 60_000 }
};

function reportEventError(socket, event, error, acknowledge) {
  const isExpected = error instanceof ApiError;
  if (!isExpected) console.error("Socket event failed:", error);

  const result = {
    ok: false,
    error: {
      message: isExpected ? error.message : "Unable to process this event"
    }
  };

  if (typeof acknowledge === "function") {
    acknowledge(result);
  } else {
    socket.emit("chat:error", { event, ...result.error });
  }
}

function registerEvent(socket, limiter, event, schema, handler) {
  socket.on(event, async (payload, acknowledge) => {
    const userId = socket.data.userId;
    const limit = EVENT_LIMITS[event];
    if (!limiter.consume(`${userId}:${event}`, limit)) {
      reportEventError(socket, event, new ApiError(429, "Too many chat events. Please slow down."), acknowledge);
      return;
    }

    const parsed = schema.safeParse(payload);
    if (!parsed.success) {
      reportEventError(
        socket,
        event,
        new ApiError(400, parsed.error.issues[0]?.message ?? "Invalid event payload"),
        acknowledge
      );
      return;
    }

    try {
      const result = await handler(parsed.data, userId);
      if (typeof acknowledge === "function") acknowledge({ ok: true, ...result });
    } catch (error) {
      reportEventError(socket, event, error, acknowledge);
    }
  });
}

function clearTypingForSocket(io, socket, timers) {
  const socketTimers = timers.get(socket.id);
  if (!socketTimers) return;

  for (const [conversationId, timer] of socketTimers) {
    clearTimeout(timer);
    io.to(conversationRoom(conversationId))
      .except(socket.id)
      .emit("typing:update", {
        conversationId,
        userId: socket.data.userId,
        isTyping: false
      });
  }
  timers.delete(socket.id);
}

export function createSocketServer(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.FRONTEND_ORIGIN,
      credentials: true,
      methods: ["GET", "POST"]
    }
  });
  const limiter = new SocketRateLimiter();
  const typingTimers = new Map();

  io.use(async (socket, next) => {
    try {
      const origin = socket.handshake.headers.origin;
      if (origin && origin !== env.FRONTEND_ORIGIN) {
        throw new ApiError(403, "Cross-origin request rejected");
      }

      const cookies = parseCookie(socket.handshake.headers.cookie ?? "");
      const token = cookies[AUTH_COOKIE];
      if (!token) throw new ApiError(401, "Authentication required");

      const { user, session } = await authenticateSessionToken(token);

      socket.data.userId = user.id;
      socket.data.sessionId = session.jti;
      socket.data.sessionFingerprint = fingerprintSessionToken(token);
      next();
    } catch (error) {
      if (!(error instanceof ApiError)) {
        console.error("Socket authentication failed:", error);
      }
      next(new Error("Authentication required"));
    }
  });

  io.on("connection", (socket) => {
    const userId = socket.data.userId;
    socket.join(userRoom(userId));
    void setUserOnline(io, userId).catch((error) => console.error("Unable to update user presence:", error));

    registerEvent(socket, limiter, "conversation:join", conversationEventSchema, async ({ conversationId }) => {
      await requireConversationMember(conversationId, userId);
      await socket.join(conversationRoom(conversationId));
      return { conversationId };
    });

    registerEvent(socket, limiter, "conversation:leave", conversationEventSchema, async ({ conversationId }) => {
      await requireConversationMember(conversationId, userId);
      await socket.leave(conversationRoom(conversationId));
      const socketTimers = typingTimers.get(socket.id);
      if (socketTimers?.has(conversationId)) {
        clearTimeout(socketTimers.get(conversationId));
        socketTimers.delete(conversationId);
        if (socketTimers.size === 0) typingTimers.delete(socket.id);
        socket.to(conversationRoom(conversationId)).emit("typing:update", {
          conversationId,
          userId,
          isTyping: false
        });
      }
      return { conversationId };
    });

    registerEvent(socket, limiter, "message:send", messageEventSchema, async ({ conversationId, text }) => {
      const result = await sendMessage(conversationId, userId, text);
      publishNewMessage(io, result, socket.id);
      return {
        message: result.message,
        conversation: result.summaries[userId]
      };
    });

    registerEvent(socket, limiter, "message:delivered", messageStatusEventSchema, async ({ conversationId, messageId }) => {
      const result = await updateMessageStatus(conversationId, messageId, userId, "delivered");
      if (result.changed) {
        publishMessageStatus(io, result.message, result.summaries);
      }
      return { message: result.message };
    });

    registerEvent(socket, limiter, "message:read", messageStatusEventSchema, async ({ conversationId, messageId }) => {
      const result = await updateMessageStatus(conversationId, messageId, userId, "read");
      if (result.changed) {
        publishMessageStatus(io, result.message, result.summaries);
      }
      return { message: result.message };
    });

    for (const event of ["typing:start", "typing:stop"]) {
      registerEvent(socket, limiter, event, conversationEventSchema, async ({ conversationId }) => {
        await requireConversationMember(conversationId, userId);
        const room = conversationRoom(conversationId);
        let socketTimers = typingTimers.get(socket.id);
        if (event === "typing:start" && !socketTimers) {
          socketTimers = new Map();
          typingTimers.set(socket.id, socketTimers);
        }

        if (event === "typing:start") {
          const wasTyping = socketTimers.has(conversationId);
          clearTimeout(socketTimers.get(conversationId));
          const timer = setTimeout(() => {
            socketTimers.delete(conversationId);
            if (socketTimers.size === 0) typingTimers.delete(socket.id);
            socket.to(room).emit("typing:update", { conversationId, userId, isTyping: false });
          }, 5000);
          socketTimers.set(conversationId, timer);
          if (!wasTyping) {
            socket.to(room).emit("typing:update", { conversationId, userId, isTyping: true });
          }
        } else if (socketTimers) {
          const timer = socketTimers.get(conversationId);
          if (timer) {
            clearTimeout(timer);
            socketTimers.delete(conversationId);
            if (socketTimers.size === 0) typingTimers.delete(socket.id);
            socket.to(room).emit("typing:update", { conversationId, userId, isTyping: false });
          }
        }

        return { conversationId };
      });
    }

    socket.on("disconnect", () => {
      clearTypingForSocket(io, socket, typingTimers);
      void setUserOfflineIfDisconnected(io, userId)
        .catch((error) => console.error("Unable to update user presence:", error));
    });
  });

  return io;
}
