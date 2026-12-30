import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { Session } from "../models/Session.js";
import { User } from "../models/User.js";
import { ApiError } from "../utils/ApiError.js";
import { AUTH_COOKIE, AUTH_COOKIE_OPTIONS } from "../utils/authCookie.js";
import { verifySessionToken } from "../utils/sessionToken.js";

export async function createSession(user, response) {
  const jti = randomUUID();
  const token = jwt.sign({}, env.JWT_SECRET, {
    subject: user.id,
    jwtid: jti,
    expiresIn: env.JWT_EXPIRES_IN
  });
  const payload = jwt.decode(token);

  if (payload === null || typeof payload !== "object" || typeof payload.exp !== "number") {
    throw new Error("Unable to determine session expiration");
  }

  const expiresAt = new Date(payload.exp * 1000);
  await Session.create({ jti, userId: user._id, expiresAt });

  response.cookie(AUTH_COOKIE, token, {
    ...AUTH_COOKIE_OPTIONS,
    maxAge: Math.max(0, expiresAt.getTime() - Date.now())
  });
}

export async function authenticateSessionToken(token) {
  const payload = verifySessionToken(token);
  if (typeof payload.jti !== "string") {
    throw new ApiError(401, "Authentication required");
  }

  const [session, user] = await Promise.all([
    Session.findOne({
      jti: payload.jti,
      userId: payload.sub,
      expiresAt: { $gt: new Date() }
    }).select("_id jti userId expiresAt").lean(),
    User.findById(payload.sub)
  ]);

  if (!session || !user) {
    throw new ApiError(401, "Authentication required");
  }

  return { session, user };
}

export async function revokeSession(userId, jti) {
  await Session.deleteOne({ userId, jti });
}

export function clearSessionCookie(response) {
  response.clearCookie(AUTH_COOKIE, AUTH_COOKIE_OPTIONS);
}
