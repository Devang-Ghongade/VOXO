import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, afterEach, before, beforeEach, test } from "node:test";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose from "mongoose";
import { io as createSocketClient } from "socket.io-client";
import request from "supertest";
import { authLimiter } from "../src/middleware/rateLimiters.js";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-only-signing-secret-that-is-long-enough";
process.env.JWT_EXPIRES_IN = "1h";
process.env.FRONTEND_ORIGIN = "http://127.0.0.1:4173";
process.env.COOKIE_SECURE = "false";
process.env.COOKIE_SAME_SITE = "lax";

let mongo;
let app;
let httpServer;
let socketServer;
let serverOrigin;
let User;
let Conversation;
let Message;
let Session;
const sockets = new Set();

function timeout(promise, message = "Timed out waiting for a Socket.IO event") {
  let timer;
  return Promise.race([
    promise,
    new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(new Error(message)), 6000);
    })
  ]).finally(() => clearTimeout(timer));
}

function waitForEvent(socket, event) {
  return timeout(new Promise((resolve) => socket.once(event, resolve)));
}

function emitAck(socket, event, payload) {
  return timeout(new Promise((resolve) => socket.emit(event, payload, resolve)));
}

async function createAccounts() {
  const passwordHash = await bcrypt.hash("messaging-test-password", 4);
  const users = await User.create([
    { name: "Sender Person", email: "sender@example.test", passwordHash },
    { name: "Recipient Person", email: "recipient@example.test", passwordHash },
    { name: "Outside Person", email: "outside@example.test", passwordHash }
  ]);
  const accounts = {};

  for (const [key, user] of [["sender", users[0]], ["recipient", users[1]], ["outside", users[2]]]) {
    const response = await request(httpServer)
      .post("/api/v1/auth/login")
      .send({ email: user.email, password: "messaging-test-password" })
      .expect(200);
    const cookieHeader = response.headers["set-cookie"]?.[0];
    assert.ok(cookieHeader, "login should issue the HttpOnly session cookie");
    accounts[key] = {
      user,
      cookie: cookieHeader.split(";")[0]
    };
  }

  return accounts;
}

function connectSocket(cookie) {
  return timeout(new Promise((resolve, reject) => {
    const socket = createSocketClient(serverOrigin, {
      extraHeaders: { Cookie: cookie },
      forceNew: true,
      reconnection: false,
      transports: ["websocket"]
    });
    sockets.add(socket);
    socket.once("connect", () => resolve(socket));
    socket.once("connect_error", (error) => reject(error));
  }), "Socket.IO client did not authenticate and connect");
}

before(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  process.env.MONGODB_URI = mongo.getUri();

  const [
    { app: expressApp },
    { createSocketServer },
    { User: UserModel },
    { Conversation: ConversationModel },
    { Message: MessageModel },
    { Session: SessionModel }
  ] = await Promise.all([
    import("../src/app.js"),
    import("../src/realtime/socketServer.js"),
    import("../src/models/User.js"),
    import("../src/models/Conversation.js"),
    import("../src/models/Message.js"),
    import("../src/models/Session.js")
  ]);

  app = expressApp;
  User = UserModel;
  Conversation = ConversationModel;
  Message = MessageModel;
  Session = SessionModel;
  await mongoose.connect(mongo.getUri());

  httpServer = createServer(app);
  socketServer = createSocketServer(httpServer);
  app.set("io", socketServer);
  await new Promise((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
  serverOrigin = `http://127.0.0.1:${httpServer.address().port}`;
});

beforeEach(async () => {
  authLimiter.resetKey("::ffff:127.0.0.1");
  authLimiter.resetKey("127.0.0.1");
  await Promise.all([
    User.deleteMany({}),
    Conversation.deleteMany({}),
    Message.deleteMany({}),
    Session.deleteMany({})
  ]);
});

afterEach(async () => {
  const connectedSockets = [...sockets].filter((socket) => socket.connected);
  const disconnectEvents = connectedSockets.map((socket) =>
    new Promise((resolve) => socket.once("disconnect", resolve))
  );
  for (const socket of sockets) socket.disconnect();
  await Promise.all(disconnectEvents);
  sockets.clear();
});

after(async () => {
  if (socketServer) {
    await new Promise((resolve) => socketServer.close(resolve));
  }
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

test("persists private messages, updates unread counts, and hides conversations from non-members", async () => {
  const { sender, recipient, outside } = await createAccounts();
  const created = await request(httpServer)
    .post("/api/v1/conversations")
    .set("Cookie", sender.cookie)
    .send({ recipientId: recipient.user.id })
    .expect(200);
  const conversationId = created.body.conversation.id;
  await request(httpServer)
    .post("/api/v1/conversations")
    .set("Cookie", sender.cookie)
    .send({ recipientId: sender.user.id.toUpperCase() })
    .expect(400);

  const repeated = await request(httpServer)
    .post("/api/v1/conversations")
    .set("Cookie", sender.cookie)
    .send({ recipientId: recipient.user.id })
    .expect(200);
  assert.equal(repeated.body.conversation.id, conversationId, "one pair should reuse its private conversation");
  await request(httpServer)
    .post("/api/v1/conversations")
    .set("Cookie", sender.cookie)
    .send({ recipientId: outside.user.id })
    .expect(200);

  const sent = await request(httpServer)
    .post(`/api/v1/conversations/${conversationId}/messages`)
    .set("Cookie", sender.cookie)
    .send({ text: "A private persisted message" })
    .expect(201);
  assert.equal(sent.body.message.senderId, sender.user.id);
  assert.equal(sent.body.message.status, "sent");

  const stored = await Message.findById(sent.body.message.id).lean();
  assert.equal(stored.text, "A private persisted message");
  assert.equal(stored.senderId.toString(), sender.user.id);
  assert.equal(stored.recipientId.toString(), recipient.user.id);

  const recipientList = await request(httpServer)
    .get("/api/v1/conversations")
    .set("Cookie", recipient.cookie)
    .expect(200);
  assert.equal(recipientList.body.conversations[0].unreadCount, 1);
  assert.equal(recipientList.body.conversations[0].lastMessage.text, stored.text);
  assert.equal(recipientList.body.conversations[0].lastMessage.status, "sent");
  const senderList = await request(httpServer)
    .get("/api/v1/conversations")
    .set("Cookie", sender.cookie)
    .expect(200);
  assert.equal(senderList.body.conversations[0].id, conversationId);

  const history = await request(httpServer)
    .get(`/api/v1/conversations/${conversationId}/messages`)
    .set("Cookie", recipient.cookie)
    .expect(200);
  assert.equal(history.body.messages[0].status, "read");
  assert.equal(history.body.conversation.unreadCount, 0);
  assert.equal(history.body.conversation.lastMessage.status, "read");
  assert.equal((await Message.findById(sent.body.message.id)).status, "read");

  await request(httpServer)
    .get(`/api/v1/conversations/${conversationId}/messages`)
    .set("Cookie", outside.cookie)
    .expect(404);
  await request(httpServer)
    .post(`/api/v1/conversations/${conversationId}/messages`)
    .set("Cookie", outside.cookie)
    .send({ text: "This must not be stored" })
    .expect(404);
  assert.equal(await Message.countDocuments({ conversationId }), 1);
});

test("registers and authenticates users without exposing password hashes", async () => {
  const registration = await request(httpServer)
    .post("/api/v1/auth/register")
    .send({
      name: "Registered Person",
      email: "registered@example.test",
      password: "registration-password"
    })
    .expect(201);
  const registrationCookie = registration.headers["set-cookie"]?.[0];
  const token = registrationCookie?.match(/sapphire_session=([^;]+)/)?.[1];
  const payload = token ? jwt.decode(token) : null;

  assert.ok(registrationCookie);
  assert.equal(typeof payload?.jti, "string");
  assert.match(registrationCookie, /HttpOnly/i);
  assert.match(registrationCookie, /SameSite=Lax/i);
  const cookieMaxAge = Number(registrationCookie.match(/Max-Age=(\d+)/i)?.[1]);
  assert.ok(Math.abs(cookieMaxAge - (payload.exp - Date.now() / 1000)) <= 1);
  const storedSession = await Session.findOne({ jti: payload.jti });
  assert.equal(storedSession.expiresAt.getTime(), payload.exp * 1000);
  assert.equal(registration.body.user.email, "registered@example.test");
  assert.equal("passwordHash" in registration.body.user, false);

  const cookie = registrationCookie.split(";")[0];
  await request(httpServer)
    .get("/api/v1/auth/me")
    .set("Cookie", cookie)
    .expect(200)
    .expect(({ body }) => {
      assert.equal(body.user.id, registration.body.user.id);
      assert.equal("passwordHash" in body.user, false);
    });

  await request(httpServer)
    .post("/api/v1/auth/register")
    .send({
      name: "Registered Person",
      email: "registered@example.test",
      password: "registration-password"
    })
    .expect(409);

  await request(httpServer)
    .post("/api/v1/auth/login")
    .send({ email: "registered@example.test", password: "registration-password" })
    .expect(200)
    .expect(({ headers, body }) => {
      assert.match(headers["set-cookie"]?.[0] ?? "", /HttpOnly/i);
      assert.equal(body.user.id, registration.body.user.id);
      assert.equal("passwordHash" in body.user, false);
    });

  await request(httpServer)
    .post("/api/v1/auth/login")
    .send({ email: "registered@example.test", password: "incorrect-password" })
    .expect(401);
});

test("applies liveness and MongoDB readiness checks", async () => {
  await request(httpServer)
    .get("/api/v1/health")
    .expect(200)
    .expect(({ body }) => assert.equal(body.status, "ok"));
  await request(httpServer)
    .get("/api/v1/health/live")
    .expect(200)
    .expect(({ body }) => assert.equal(body.status, "ok"));
  await request(httpServer)
    .get("/api/v1/health/ready")
    .expect(200)
    .expect(({ body }) => {
      assert.equal(body.status, "ready");
      assert.equal(body.database, "connected");
    });

  const database = mongoose.connection.db;
  const originalAdmin = database.admin;
  database.admin = () => ({ ping: async () => { throw new Error("Injected ping failure"); } });

  try {
    await request(httpServer)
      .get("/api/v1/health/ready")
      .expect(503)
      .expect(({ body }) => {
        assert.equal(body.status, "not_ready");
        assert.equal(body.database, "unavailable");
      });
    await request(httpServer)
      .get("/api/v1/health/live")
      .expect(200);
  } finally {
    database.admin = originalAdmin;
  }
});

test("rejects cross-origin REST and Socket.IO cookie requests", async () => {
  const { sender, recipient } = await createAccounts();
  await request(httpServer)
    .post("/api/v1/auth/logout")
    .set("Cookie", sender.cookie)
    .set("Origin", "https://attacker.example")
    .expect(403);
  await request(httpServer)
    .post("/api/v1/auth/logout")
    .set("Cookie", sender.cookie)
    .set("Sec-Fetch-Site", "cross-site")
    .expect(403);
  await request(httpServer)
    .get("/api/v1/auth/me")
    .set("Cookie", sender.cookie)
    .expect(200);

  await request(httpServer)
    .post("/api/v1/conversations")
    .set("Cookie", sender.cookie)
    .set("Origin", process.env.FRONTEND_ORIGIN)
    .set("Sec-Fetch-Site", "cross-site")
    .send({ recipientId: recipient.user.id })
    .expect(200);

  const socket = createSocketClient(serverOrigin, {
    extraHeaders: {
      Cookie: sender.cookie,
      Origin: "https://attacker.example"
    },
    forceNew: true,
    reconnection: false,
    transports: ["websocket"]
  });
  sockets.add(socket);
  const error = await timeout(new Promise((resolve) => socket.once("connect_error", resolve)));
  assert.match(error.message, /authentication required/i);
});

test("reports oversized JSON request bodies as HTTP 413", async () => {
  await request(httpServer)
    .post("/api/v1/auth/register")
    .send({ name: "Oversized", payload: "x".repeat(12 * 1024) })
    .expect(413)
    .expect(({ body }) => assert.equal(body.message, "Request body is too large"));
});

test("logout clears the browser cookie and rejects requests without it", async () => {
  const { sender } = await createAccounts();
  const logout = await request(httpServer)
    .post("/api/v1/auth/logout")
    .set("Cookie", sender.cookie)
    .expect(200);

  assert.match(logout.headers["set-cookie"]?.[0] ?? "", /sapphire_session=;/);
  await request(httpServer)
    .get("/api/v1/auth/me")
    .expect(401);
});

test("revokes a logged-out session for REST and sockets while allowing a new login", async () => {
  const { sender } = await createAccounts();
  await request(httpServer)
    .get("/api/v1/auth/me")
    .set("Cookie", sender.cookie)
    .expect(200);
  await request(httpServer)
    .post("/api/v1/auth/logout")
    .set("Cookie", sender.cookie)
    .expect(200);

  await request(httpServer)
    .get("/api/v1/auth/me")
    .set("Cookie", sender.cookie)
    .expect(401);

  const revokedSocket = createSocketClient(serverOrigin, {
    extraHeaders: { Cookie: sender.cookie },
    forceNew: true,
    reconnection: false,
    transports: ["websocket"]
  });
  sockets.add(revokedSocket);
  const socketError = await timeout(new Promise((resolve) => {
    revokedSocket.once("connect_error", resolve);
  }));
  assert.match(socketError.message, /authentication required/i);
  revokedSocket.disconnect();

  const freshLogin = await request(httpServer)
    .post("/api/v1/auth/login")
    .send({ email: sender.user.email, password: "messaging-test-password" })
    .expect(200);
  const freshCookie = freshLogin.headers["set-cookie"]?.[0]?.split(";")[0];
  assert.ok(freshCookie);
  assert.notEqual(freshCookie, sender.cookie);
  await request(httpServer)
    .get("/api/v1/auth/me")
    .set("Cookie", freshCookie)
    .expect(200);
  const freshSocket = await connectSocket(freshCookie);
  assert.equal(freshSocket.connected, true);
});

test("persists identical text submissions as separate messages", async () => {
  const { sender, recipient } = await createAccounts();
  const created = await request(httpServer)
    .post("/api/v1/conversations")
    .set("Cookie", sender.cookie)
    .send({ recipientId: recipient.user.id })
    .expect(200);
  const conversationId = created.body.conversation.id;
  const body = { text: "I meant to send this twice" };

  const first = await request(httpServer)
    .post(`/api/v1/conversations/${conversationId}/messages`)
    .set("Cookie", sender.cookie)
    .send(body)
    .expect(201);
  const second = await request(httpServer)
    .post(`/api/v1/conversations/${conversationId}/messages`)
    .set("Cookie", sender.cookie)
    .send(body)
    .expect(201);

  assert.notEqual(first.body.message.id, second.body.message.id);
  assert.equal(await Message.countDocuments({ conversationId }), 2);
  const recipientList = await request(httpServer)
    .get("/api/v1/conversations")
    .set("Cookie", recipient.cookie)
    .expect(200);
  assert.equal(recipientList.body.conversations[0].unreadCount, 2);
});

test("rejects invalid REST message payloads without persisting messages", async () => {
  const { sender, recipient } = await createAccounts();
  const created = await request(httpServer)
    .post("/api/v1/conversations")
    .set("Cookie", sender.cookie)
    .send({ recipientId: recipient.user.id })
    .expect(200);
  const conversationId = created.body.conversation.id;
  const endpoint = `/api/v1/conversations/${conversationId}/messages`;

  await request(httpServer)
    .post(endpoint)
    .set("Cookie", sender.cookie)
    .send({ text: "   " })
    .expect(400);
  await request(httpServer)
    .post(endpoint)
    .set("Cookie", sender.cookie)
    .send({ text: "x".repeat(4001) })
    .expect(400);
  await request(httpServer)
    .post(endpoint)
    .set("Cookie", sender.cookie)
    .send({ text: "Valid text", senderId: recipient.user.id })
    .expect(400);
  await request(httpServer)
    .post("/api/v1/conversations/not-an-object-id/messages")
    .set("Cookie", sender.cookie)
    .send({ text: "Valid text" })
    .expect(400);

  assert.equal(await Message.countDocuments({ conversationId }), 0);
});

test("marks a history page read once and decrements its unread count exactly once", async () => {
  const { sender, recipient } = await createAccounts();
  const created = await request(httpServer)
    .post("/api/v1/conversations")
    .set("Cookie", sender.cookie)
    .send({ recipientId: recipient.user.id })
    .expect(200);
  const conversationId = created.body.conversation.id;

  for (const text of ["First unread message", "Second unread message"]) {
    await request(httpServer)
      .post(`/api/v1/conversations/${conversationId}/messages`)
      .set("Cookie", sender.cookie)
      .send({ text })
      .expect(201);
  }

  const firstRead = await request(httpServer)
    .get(`/api/v1/conversations/${conversationId}/messages`)
    .set("Cookie", recipient.cookie)
    .expect(200);
  assert.deepEqual(firstRead.body.messages.map((message) => message.status), ["read", "read"]);
  assert.equal(firstRead.body.conversation.unreadCount, 0);
  assert.equal(firstRead.body.conversation.lastMessage.status, "read");
  const readAtValues = firstRead.body.messages.map((message) => message.readAt);
  assert.ok(readAtValues.every(Boolean));

  const repeatedRead = await request(httpServer)
    .get(`/api/v1/conversations/${conversationId}/messages`)
    .set("Cookie", recipient.cookie)
    .expect(200);
  assert.equal(repeatedRead.body.conversation.unreadCount, 0);
  assert.deepEqual(repeatedRead.body.messages.map((message) => message.readAt), readAtValues);
  assert.equal(await Message.countDocuments({ conversationId, status: "read" }), 2);
});

test("delivers authenticated socket messages and updates delivered/read receipts", async () => {
  const { sender, recipient } = await createAccounts();
  const created = await request(httpServer)
    .post("/api/v1/conversations")
    .set("Cookie", sender.cookie)
    .send({ recipientId: recipient.user.id })
    .expect(200);
  const conversationId = created.body.conversation.id;
  const [senderSocket, recipientSocket] = await Promise.all([
    connectSocket(sender.cookie),
    connectSocket(recipient.cookie)
  ]);

  const joined = await emitAck(recipientSocket, "conversation:join", { conversationId });
  assert.equal(joined.ok, true);

  const receivedMessage = waitForEvent(recipientSocket, "message:new");
  const sendResult = await emitAck(senderSocket, "message:send", {
    conversationId,
    text: "Delivered over Socket.IO"
  });
  assert.equal(sendResult.ok, true);
  const received = await receivedMessage;
  assert.equal(received.message.id, sendResult.message.id);
  assert.equal(received.message.senderId, sender.user.id);
  assert.equal((await Message.findById(received.message.id)).text, "Delivered over Socket.IO");

  const deliveredStatus = waitForEvent(senderSocket, "messages:status");
  const delivered = await emitAck(recipientSocket, "message:delivered", {
    conversationId,
    messageId: received.message.id
  });
  assert.equal(delivered.ok, true);
  assert.equal((await deliveredStatus).status, "delivered");

  const readStatus = waitForEvent(senderSocket, "messages:status");
  const read = await emitAck(recipientSocket, "message:read", {
    conversationId,
    messageId: received.message.id
  });
  assert.equal(read.ok, true);
  assert.equal((await readStatus).status, "read");
  assert.equal((await Message.findById(received.message.id)).status, "read");

  const repeatedRead = await emitAck(recipientSocket, "message:read", {
    conversationId,
    messageId: received.message.id
  });
  assert.equal(repeatedRead.ok, true);

  const recipientList = await request(httpServer)
    .get("/api/v1/conversations")
    .set("Cookie", recipient.cookie)
    .expect(200);
  assert.equal(recipientList.body.conversations[0].unreadCount, 0);

  const senderDisconnected = waitForEvent(senderSocket, "disconnect");
  await request(httpServer)
    .post("/api/v1/auth/logout")
    .set("Cookie", sender.cookie)
    .expect(200);
  await senderDisconnected;
  assert.equal(recipientSocket.connected, true);
});

test("reconnects an authenticated socket and rejoins an authorized conversation", async () => {
  const { sender, recipient } = await createAccounts();
  const created = await request(httpServer)
    .post("/api/v1/conversations")
    .set("Cookie", sender.cookie)
    .send({ recipientId: recipient.user.id })
    .expect(200);
  const conversationId = created.body.conversation.id;
  const [senderSocket, recipientSocket] = await Promise.all([
    connectSocket(sender.cookie),
    connectSocket(recipient.cookie)
  ]);
  await emitAck(senderSocket, "conversation:join", { conversationId });
  await emitAck(recipientSocket, "conversation:join", { conversationId });

  const disconnected = waitForEvent(recipientSocket, "disconnect");
  recipientSocket.disconnect();
  await disconnected;
  const reconnected = waitForEvent(recipientSocket, "connect");
  recipientSocket.connect();
  await reconnected;

  const rejoined = await emitAck(recipientSocket, "conversation:join", { conversationId });
  assert.equal(rejoined.ok, true);

  const typingUpdate = waitForEvent(recipientSocket, "typing:update");
  const typingStarted = await emitAck(senderSocket, "typing:start", { conversationId });
  assert.equal(typingStarted.ok, true);
  assert.equal((await typingUpdate).isTyping, true);
});

test("authorizes socket events, rejects spoofed or malformed messages, and expires typing state", async () => {
  const { sender, recipient, outside } = await createAccounts();
  const created = await request(httpServer)
    .post("/api/v1/conversations")
    .set("Cookie", sender.cookie)
    .send({ recipientId: recipient.user.id })
    .expect(200);
  const conversationId = created.body.conversation.id;
  const outsiderSocket = await connectSocket(outside.cookie);
  const recipientSocket = await connectSocket(recipient.cookie);
  const recipientJoin = await emitAck(recipientSocket, "conversation:join", { conversationId });
  assert.equal(recipientJoin.ok, true);
  let typingBroadcasts = 0;
  recipientSocket.on("typing:update", () => {
    typingBroadcasts += 1;
  });

  const joinResult = await emitAck(outsiderSocket, "conversation:join", { conversationId });
  assert.equal(joinResult.ok, false);

  const unauthorizedSend = await emitAck(outsiderSocket, "message:send", {
    conversationId,
    text: "Not a participant"
  });
  assert.equal(unauthorizedSend.ok, false);
  const unauthorizedTyping = await emitAck(outsiderSocket, "typing:start", { conversationId });
  assert.equal(unauthorizedTyping.ok, false);
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(typingBroadcasts, 0);

  const senderSocket = await connectSocket(sender.cookie);
  const spoofedSend = await emitAck(senderSocket, "message:send", {
    conversationId,
    senderId: recipient.user.id,
    text: "Spoofed sender"
  });
  assert.equal(spoofedSend.ok, false);

  const blankSend = await emitAck(senderSocket, "message:send", {
    conversationId,
    text: "   "
  });
  assert.equal(blankSend.ok, false);
  assert.equal(await Message.countDocuments({ conversationId }), 0);

  const senderJoin = await emitAck(senderSocket, "conversation:join", { conversationId });
  assert.equal(senderJoin.ok, true);
  const typingStarted = waitForEvent(recipientSocket, "typing:update");
  const startTyping = await emitAck(senderSocket, "typing:start", { conversationId });
  assert.equal(startTyping.ok, true);
  assert.equal((await typingStarted).isTyping, true);
  const typingStopped = await waitForEvent(recipientSocket, "typing:update");
  assert.equal(typingStopped.isTyping, false);
});

test("rejects Socket.IO connections without a valid session cookie", async () => {
  const socket = createSocketClient(serverOrigin, {
    forceNew: true,
    reconnection: false,
    transports: ["websocket"]
  });
  sockets.add(socket);
  const error = await timeout(new Promise((resolve) => socket.once("connect_error", resolve)));
  assert.match(error.message, /authentication required/i);
});

test("removes a newly persisted message when conversation preview persistence fails", async () => {
  const { sender, recipient } = await createAccounts();
  const created = await request(httpServer)
    .post("/api/v1/conversations")
    .set("Cookie", sender.cookie)
    .send({ recipientId: recipient.user.id })
    .expect(200);
  const conversationId = created.body.conversation.id;
  const originalFindOneAndUpdate = Conversation.findOneAndUpdate;

  Conversation.findOneAndUpdate = function (filter, update, ...options) {
    if (Array.isArray(update)) {
      return Promise.reject(new Error("Injected conversation update failure"));
    }
    return originalFindOneAndUpdate.call(this, filter, update, ...options);
  };

  try {
    await request(httpServer)
      .post(`/api/v1/conversations/${conversationId}/messages`)
      .set("Cookie", sender.cookie)
      .send({ text: "This operation must roll back" })
      .expect(500);
  } finally {
    Conversation.findOneAndUpdate = originalFindOneAndUpdate;
  }

  const conversation = await Conversation.findById(conversationId);
  assert.equal(await Message.countDocuments({ conversationId }), 0);
  assert.equal(conversation.unreadCounts.get(recipient.user.id), 0);
  assert.equal(conversation.lastMessage, null);
});

test("rolls back message status changes when the message update operation fails", async () => {
  const { sender, recipient } = await createAccounts();
  const created = await request(httpServer)
    .post("/api/v1/conversations")
    .set("Cookie", sender.cookie)
    .send({ recipientId: recipient.user.id })
    .expect(200);
  const conversationId = created.body.conversation.id;
  const sent = await request(httpServer)
    .post(`/api/v1/conversations/${conversationId}/messages`)
    .set("Cookie", sender.cookie)
    .send({ text: "Message update rollback check" })
    .expect(201);
  const originalUpdateMany = Message.updateMany;

  Message.updateMany = function (...args) {
    return originalUpdateMany.call(this, ...args).then(() => {
      throw new Error("Injected message update failure");
    });
  };

  try {
    await request(httpServer)
      .get(`/api/v1/conversations/${conversationId}/messages`)
      .set("Cookie", recipient.cookie)
      .expect(500);
  } finally {
    Message.updateMany = originalUpdateMany;
  }

  const message = await Message.findById(sent.body.message.id);
  const conversation = await Conversation.findById(conversationId);
  assert.equal(message.status, "sent");
  assert.equal(conversation.unreadCounts.get(recipient.user.id), 1);
  assert.equal(conversation.lastMessage.status, "sent");
});

test("keeps read receipts and unread counts consistent when conversation update fails", async () => {
  const { sender, recipient } = await createAccounts();
  const created = await request(httpServer)
    .post("/api/v1/conversations")
    .set("Cookie", sender.cookie)
    .send({ recipientId: recipient.user.id })
    .expect(200);
  const conversationId = created.body.conversation.id;
  const sent = await request(httpServer)
    .post(`/api/v1/conversations/${conversationId}/messages`)
    .set("Cookie", sender.cookie)
    .send({ text: "Read-state consistency check" })
    .expect(201);
  const originalFindOneAndUpdate = Conversation.findOneAndUpdate;

  Conversation.findOneAndUpdate = function (filter, update, ...options) {
    if (Array.isArray(update)) {
      return Promise.reject(new Error("Injected conversation update failure"));
    }
    return originalFindOneAndUpdate.call(this, filter, update, ...options);
  };

  try {
    await request(httpServer)
      .get(`/api/v1/conversations/${conversationId}/messages`)
      .set("Cookie", recipient.cookie)
      .expect(500);
  } finally {
    Conversation.findOneAndUpdate = originalFindOneAndUpdate;
  }

  const message = await Message.findById(sent.body.message.id);
  const conversation = await Conversation.findById(conversationId);
  assert.deepEqual({
    messageStatus: message.status,
    unreadCount: conversation.unreadCounts.get(recipient.user.id),
    lastMessageStatus: conversation.lastMessage.status
  }, {
    messageStatus: "sent",
    unreadCount: 1,
    lastMessageStatus: "sent"
  });
});

test("rolls back a socket read receipt when conversation persistence fails", async () => {
  const { sender, recipient } = await createAccounts();
  const created = await request(httpServer)
    .post("/api/v1/conversations")
    .set("Cookie", sender.cookie)
    .send({ recipientId: recipient.user.id })
    .expect(200);
  const conversationId = created.body.conversation.id;
  const sent = await request(httpServer)
    .post(`/api/v1/conversations/${conversationId}/messages`)
    .set("Cookie", sender.cookie)
    .send({ text: "Socket read rollback check" })
    .expect(201);
  const recipientSocket = await connectSocket(recipient.cookie);
  const originalFindOneAndUpdate = Conversation.findOneAndUpdate;

  Conversation.findOneAndUpdate = function (filter, update, ...options) {
    if (Array.isArray(update)) {
      return Promise.reject(new Error("Injected conversation update failure"));
    }
    return originalFindOneAndUpdate.call(this, filter, update, ...options);
  };

  let result;
  try {
    result = await emitAck(recipientSocket, "message:read", {
      conversationId,
      messageId: sent.body.message.id
    });
  } finally {
    Conversation.findOneAndUpdate = originalFindOneAndUpdate;
  }

  assert.equal(result.ok, false);
  const message = await Message.findById(sent.body.message.id);
  const conversation = await Conversation.findById(conversationId);
  assert.equal(message.status, "sent");
  assert.equal(conversation.unreadCounts.get(recipient.user.id), 1);
  assert.equal(conversation.lastMessage.status, "sent");
  await request(httpServer)
    .post("/api/v1/auth/logout")
    .set("Cookie", recipient.cookie)
    .expect(200);
});
