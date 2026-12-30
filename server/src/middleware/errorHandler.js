import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";

export function notFound(request, response, next) {
  next(new ApiError(404, "Route not found"));
}

export function errorHandler(error, request, response, next) {
  if (response.headersSent) {
    return next(error);
  }

  if (error?.code === 11000) {
    const message = error.keyPattern?.email
      ? "An account with this email already exists"
      : "This resource already exists";
    return response.status(409).json({ message });
  }

  if (error?.type === "entity.parse.failed") {
    return response.status(400).json({ message: "Request body must contain valid JSON" });
  }

  if (error?.type === "entity.too.large") {
    return response.status(413).json({ message: "Request body is too large" });
  }

  const statusCode = error instanceof ApiError ? error.statusCode : 500;
  if (statusCode >= 500) {
    console.error(error);
  }

  return response.status(statusCode).json({
    message: statusCode === 500 && env.NODE_ENV === "production"
      ? "An unexpected error occurred"
      : error.message
  });
}
