import * as authService from "../services/authService.js";
import { AUTH_COOKIE } from "../utils/authCookie.js";
import { disconnectSessionSockets } from "../realtime/sessionConnections.js";

export async function register(request, response) {
  const user = await authService.register(request.body, response);
  response.status(201).json({ user });
}

export async function login(request, response) {
  const user = await authService.login(request.body, response);
  response.status(200).json({ user });
}

export function currentUser(request, response) {
  response.status(200).json({ user: authService.getCurrentUser(request.user) });
}

export async function logout(request, response) {
  await authService.logout(response, request.user.id, request.session.jti);
  await disconnectSessionSockets(
    request.app.get("io"),
    request.user.id,
    request.cookies?.[AUTH_COOKIE]
  );
  response.status(200).json({ message: "Logged out successfully" });
}
