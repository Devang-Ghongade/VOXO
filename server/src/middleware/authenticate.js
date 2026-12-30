import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AUTH_COOKIE } from "../utils/authCookie.js";
import { authenticateSessionToken } from "../services/sessionService.js";

export const authenticate = asyncHandler(async (request, response, next) => {
  const token = request.cookies?.[AUTH_COOKIE];

  if (!token) {
    throw new ApiError(401, "Authentication required");
  }

  const { user, session } = await authenticateSessionToken(token);
  request.user = user;
  request.session = session;
  next();
});
