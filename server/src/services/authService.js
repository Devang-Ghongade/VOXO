import bcrypt from "bcryptjs";
import { User } from "../models/User.js";
import { ApiError } from "../utils/ApiError.js";
import {
  clearSessionCookie,
  createSession,
  revokeSession
} from "./sessionService.js";

const BCRYPT_ROUNDS = 12;

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    avatar: user.avatar,
    online: user.online,
    lastSeen: user.lastSeen,
    createdAt: user.createdAt
  };
}

export async function register({ name, email, password }, response) {
  const existingUser = await User.exists({ email });
  if (existingUser) {
    throw new ApiError(409, "An account with this email already exists");
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await User.create({ name, email, passwordHash, online: true });
  await createSession(user, response);
  return publicUser(user);
}

export async function login({ email, password }, response) {
  const user = await User.findOne({ email }).select("+passwordHash");
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new ApiError(401, "Invalid email or password");
  }

  user.online = true;
  await user.save();
  await createSession(user, response);
  return publicUser(user);
}

export function getCurrentUser(user) {
  return publicUser(user);
}

export async function logout(response, userId, jti) {
  await revokeSession(userId, jti);
  clearSessionCookie(response);
}
