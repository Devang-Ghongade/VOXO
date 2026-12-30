import { env } from "../config/env.js";

export const AUTH_COOKIE = "sapphire_session";
export const AUTH_COOKIE_OPTIONS = Object.freeze({
  httpOnly: true,
  secure: env.COOKIE_SECURE,
  sameSite: env.COOKIE_SAME_SITE,
  path: "/"
});
