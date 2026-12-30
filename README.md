# VOXO

**Real-time Messaging**  
*Connect. Converse. Instantly.*

VOXO is a MERN real-time private messaging application. It includes cookie-based authentication, a protected people directory, persisted one-to-one conversations, message history, and authenticated Socket.IO events.

## Screenshots

### Login

![VOXO login screen](client/public/screenshots/login.jpg)

### Dashboard

![VOXO messaging dashboard](client/public/screenshots/dashboard.jpg)

### Chat Interface

![VOXO private chat interface](client/public/screenshots/chat-interface.jpg)

## Features

- Account registration, login, and logout with secure password hashing and revocable HttpOnly JWT sessions
- Protected user search by name or email
- Persistent one-to-one private messaging and conversation history
- Real-time message delivery through Socket.IO
- Live typing indicators and online presence
- Unread message counts
- Sent, delivered, and read receipts

## Project structure

- `client/` — React 19, Vite, Tailwind CSS 4, REST clients and one authenticated Socket.IO connection
- `server/` — Express 5 REST API, Mongoose models, Socket.IO, validation and authentication middleware

## Requirements

- Node.js 20.19+ or 22.12+
- npm
- MongoDB Atlas database, or a local MongoDB instance

## Setup

1. Install workspace dependencies from the project root:

   ```sh
   npm install
   ```

2. Copy `server/.env.example` to `server/.env` and configure the MongoDB connection, a unique JWT secret of at least 32 characters, and the exact browser origin that serves the frontend.
3. Copy `client/.env.example` to `client/.env` and set `VITE_API_URL` to your API origin or API base URL.
4. Start the API and frontend in separate terminals:

   ```sh
   npm run dev:server
   npm run dev:client
   ```

5. Create a production frontend bundle with `npm run build`. Start the API with `npm start`.

Run the backend integration tests with `npm run test:server`. They start an isolated one-node in-memory MongoDB replica set and do not use the configured application database.

The client uses an HttpOnly session cookie; JavaScript does not read or store the JWT. Browser requests include credentials. For production, serve over HTTPS and set `COOKIE_SECURE=true`; if the client and API are on different sites, configure `COOKIE_SAME_SITE=none` as well. Keep `FRONTEND_ORIGIN` restricted to the exact trusted client origin.

Each JWT is backed by a MongoDB session record. Logout revokes that record, and both REST and Socket.IO authentication reject revoked sessions. The cookie lifetime is derived from the JWT expiration. After deploying server-side session tracking, users with previously issued tokens must sign in again; ensure the `sessions` collection indexes are created in production so expired records are cleaned up.

Message receipt status updates (delivered and read) update message documents and conversation state in a MongoDB transaction. Use MongoDB Atlas or another transaction-capable replica set; a standalone `mongod` does not support these operations.

Unsafe REST requests and Socket.IO handshakes validate the browser `Origin` against `FRONTEND_ORIGIN` to reduce cookie-based CSRF risk. Non-browser API clients may omit `Origin`. The `/api/v1/health/live` endpoint is a liveness probe; `/api/v1/health/ready` pings MongoDB and returns HTTP 503 when it is unavailable. The original `/api/v1/health` endpoint remains available as a liveness alias.

## Environment variables

### Server (`server/.env`)

| Variable | Description |
| --- | --- |
| `NODE_ENV` | `development`, `test`, or `production` |
| `PORT` | API listening port |
| `TRUST_PROXY_HOPS` | Number of known reverse-proxy hops; keep `0` unless requests arrive through a trusted proxy |
| `MONGODB_URI` | MongoDB connection URI; use your Atlas URI for hosted MongoDB |
| `JWT_SECRET` | Private signing key; replace the example value with a random secret of at least 32 characters |
| `JWT_EXPIRES_IN` | JWT lifetime (default `7d`) |
| `FRONTEND_ORIGIN` | Exact allowed browser origin, without a path |
| `COOKIE_SECURE` | Set to `true` for HTTPS; required in production |
| `COOKIE_SAME_SITE` | `strict`, `lax`, or `none`; `none` requires `COOKIE_SECURE=true` |

### Client (`client/.env`)

| Variable | Description |
| --- | --- |
| `VITE_API_URL` | API origin or API base URL; the client adds `/api/v1` when it is not already present |

## Production deployment checklist

1. Provision MongoDB Atlas or another transaction-capable replica set. Before serving traffic, verify the `sessions` collection has a unique `jti` index and a TTL index on `expiresAt`; verify the application model indexes are built as well. Authentication also checks `expiresAt` directly, so TTL cleanup delay does not make expired sessions valid.
2. Deploy the API with `NODE_ENV=production`, `MONGODB_URI`, a strong private `JWT_SECRET`, `PORT`, the exact `FRONTEND_ORIGIN`, `COOKIE_SECURE=true`, and an appropriate `COOKIE_SAME_SITE`. Use `none` only when the frontend and API are cross-site; HTTPS is required.
3. If the API is behind a reverse proxy, set `TRUST_PROXY_HOPS` to the actual trusted proxy-chain length. Do not expose the API around that proxy or trust unverified forwarded headers; this setting controls Express client IPs used by HTTP rate limits.
4. Build the client with `VITE_API_URL` set to the deployed API origin or `/api/v1` base. Serve the generated `client/dist` directory from HTTPS static hosting and configure SPA fallback to `index.html`.
5. Configure the platform’s liveness probe to `/api/v1/health/live` and readiness probe to `/api/v1/health/ready`. Confirm CORS and browser Origin values match `FRONTEND_ORIGIN`.
6. Run `npm run test:server`, `npm run build`, and `npm audit` before release. Deploy the backend and frontend separately; this project does not deploy itself.

Rate-limit state and the Socket.IO adapter are in-memory. A multi-instance deployment needs shared stores/adapters for consistent rate limiting, rooms, and presence; without them, run a single API instance.

## API foundation

- `POST /api/v1/auth/register` — create an account and establish a session
- `POST /api/v1/auth/login` — authenticate and establish a session
- `POST /api/v1/auth/logout` — end the current session
- `GET /api/v1/auth/me` — retrieve the authenticated profile
- `GET /api/v1/users/search?q=...` — search protected user directory by name or email
- `GET /api/v1/conversations` — list the authenticated user's conversations, ordered by latest message, with unread counts
- `POST /api/v1/conversations` — create or retrieve a private conversation; body: `{ "recipientId": "<user id>" }`
- `GET /api/v1/conversations/:conversationId/messages?limit=50&cursor=<message id>` — load a chronological message page; incoming messages in that page are marked read
- `POST /api/v1/conversations/:conversationId/messages` — persist and send a text message; body: `{ "text": "..." }`
- `GET /api/v1/health` — API health response

All conversation and message routes require the HttpOnly session cookie and verify conversation membership. Message text is trimmed and limited to 4,000 characters. Message responses include `sent`, `delivered`, or `read` status; incoming message reads update the conversation's unread count.

User responses omit password hashes. Request bodies and search parameters are validated with Zod; passwords are hashed with bcrypt before storage. Message POST requests and socket message events are rate limited.

## Socket.IO

The Socket.IO server shares the Express HTTP server and authenticates the existing `sapphire_session` HttpOnly cookie and active MongoDB session during connection. The cookie name is retained for compatibility. The client sends cookies with credentials; it never reads or stores the JWT. Socket connections reconnect automatically, and the dashboard opens only one authenticated connection.

All event payloads are validated. Conversation events check membership before joining rooms, sending messages, changing receipts, or broadcasting typing status. The server derives sender IDs from the authenticated socket rather than trusting client-provided IDs.

### Client-to-server events

| Event | Payload | Purpose |
| --- | --- | --- |
| `conversation:join` / `conversation:leave` | `{ conversationId }` | Join or leave an authorized conversation room |
| `message:send` | `{ conversationId, text }` | Persist and broadcast a text message; supports an acknowledgement callback |
| `message:delivered` / `message:read` | `{ conversationId, messageId }` | Advance a recipient's message receipt |
| `typing:start` / `typing:stop` | `{ conversationId }` | Broadcast authorized typing state; the server expires inactive indicators |

### Server-to-client events

| Event | Purpose |
| --- | --- |
| `message:new` | Deliver a persisted message and the updated conversation preview |
| `messages:status` | Update sent/delivered/read receipts |
| `conversation:updated` | Refresh a participant's conversation list and unread count |
| `typing:update` | Show or clear the other participant's typing indicator |
| `presence:update` | Refresh online and last-seen information |
| `chat:error` | Report a malformed, unauthorized, rate-limited, or failed event |

Socket.IO's default in-memory adapter is used. Multi-process or multi-instance deployments need a shared adapter (for example Redis) for cross-instance rooms and presence.
