import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function crossOriginProtection(request, response, next) {
  if (SAFE_METHODS.has(request.method)) {
    return next();
  }

  const origin = request.get("origin");
  const fetchSite = request.get("sec-fetch-site");

  if (
    (origin && origin !== env.FRONTEND_ORIGIN)
    || (!origin && fetchSite === "cross-site")
  ) {
    return next(new ApiError(403, "Cross-origin request rejected"));
  }

  return next();
}
