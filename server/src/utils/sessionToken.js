import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { ApiError } from "./ApiError.js";

export function verifySessionToken(token) {
  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET);
  } catch {
    throw new ApiError(401, "Authentication required");
  }

  if (
    payload === null
    || typeof payload !== "object"
    || typeof payload.sub !== "string"
    || typeof payload.jti !== "string"
  ) {
    throw new ApiError(401, "Authentication required");
  }

  return payload;
}
