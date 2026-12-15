# Chatly API Reference

Base URL (development): `http://localhost:5000/api` (or via the Vite proxy: `http://localhost:5173/api`)

**Authentication:** after login/register the server sets an **httpOnly cookie** `chatly_token`. For Postman / Thunder Client you can instead copy the `token` from the login response and send `Authorization: Bearer <token>`.

**Errors** always look like `{ "error": "Human readable message" }` (validation errors also include `details: [{ field, message }]`).

| Status | Meaning |
|---|---|
| 400 | Invalid input |
| 401 | Not logged in / token expired or revoked |
| 403 | Logged in but not allowed (e.g. not an admin) |
| 404 | Not found **or not a member** (private data is never confirmed to outsiders) |
| 409 | Duplicate (email, phone, username) / busy |
| 413 | File too large |
| 429 | Rate limited |

---

## Auth

| Method | Endpoint | Body | Notes |
|---|---|---|---|
| POST | `/auth/register` | multipart or JSON: `name, email, phone, password, confirmPassword, [username], [avatar file]` | 201 → `{ user, token }`, sets cookie. Password: 8+ chars with a letter and a number. Phone: 10–15 digits, optional `+`. |
| POST | `/auth/login` | `{ identifier, password }` | identifier = email **or** phone |
| POST | `/auth/logout` | – | clears the cookie |
| POST | `/auth/logout-all` | – | 🔒 revokes all tokens, disconnects all sockets |
| POST | `/auth/forgot-password` | `{ email }` | always the same response. Dev without SMTP: includes `devResetUrl` |
| POST | `/auth/reset-password` | `{ token, password, confirmPassword }` | token valid 15 min, single use. Logs in on success |
| POST | `/auth/change-password` | `{ currentPassword, newPassword, confirmPassword }` | 🔒 other sessions are logged out |

## Users 🔒

| Method | Endpoint | Body / query | Response |
|---|---|---|---|
| GET | `/users/me` | – | `{ user }` (own full profile + settings) |
| PUT | `/users/me` | `{ name?, username?, about?, phone?, email? }` | `{ user }` |
| PUT | `/users/me/avatar` | multipart `avatar` | `{ user }` |
| DELETE | `/users/me/avatar` | – | `{ user }` |
| PUT | `/users/privacy` | `{ lastSeen?, online?, profilePhoto?, about? : 'everyone'|'contacts'|'nobody', status?: 'everyone'|'contacts', readReceipts?: boolean }` | `{ user }` |
| PUT | `/users/notification-settings` | `{ messages?, groups?, calls?, sound?, showPreview?, browser? }` (booleans) | `{ user }` |
| PUT | `/users/preferences` | `{ theme?: 'light'|'dark'|'system', wallpaper?, enterToSend?, fontSize? }` | `{ user }` |
| GET | `/users/search?q=` | name/username partial, email/phone exact | `{ users }` (privacy-filtered) |
| GET | `/users/:id` | – | `{ user }` + `commonGroups` (privacy-filtered) |

Public user object: `{ id, name, username, phone?(contacts only), avatar|null, about|null, isOnline, lastSeen|null, isContact }`.

## Conversations 🔒

| Method | Endpoint | Body | Notes |
|---|---|---|---|
| GET | `/conversations` | – | your chats with `lastMessage`, `unreadCount`, `pinned`, `archived`, `muted` |
| POST | `/conversations` | `{ userId }` | opens (or creates) the private chat with that user |
| GET | `/conversations/:id` | – | single chat (members only) |
| PUT | `/conversations/:id` | `{ action, muteHours? }` | action: `pin, unpin, archive, unarchive, mute, unmute, clear, delete` (per-user) |
| DELETE | `/conversations/:id` | – | delete chat from **your** list (clears your history) |
| POST | `/conversations/:id/read` | – | mark all as read |
| GET | `/conversations/:id/media` | – | shared photos, videos, docs, audio |

## Messages 🔒

| Method | Endpoint | Body / query | Notes |
|---|---|---|---|
| GET | `/messages/:conversationId?before=<messageId>&limit=40` | – | `{ messages (oldest→newest), hasMore }` – cursor pagination |
| POST | `/messages` | `{ conversationId, type, text?, mediaToken?, replyTo?, clientId? }` | type: `text, image, video, audio, voice, document`. Same as socket `message:send` |
| PUT | `/messages/:id` | `{ text }` | own messages, within 15 minutes |
| DELETE | `/messages/:id?scope=me|everyone` | – | everyone: own messages, within 2 days |
| POST | `/messages/:id/reactions` | `{ emoji }` | toggles; one reaction per user |
| POST | `/messages/:id/star` | – | toggles → `{ starred }` |
| GET | `/messages/starred` | – | your starred messages |
| POST | `/messages/:id/forward` | `{ conversationIds: [..max 5] }` | |
| POST | `/messages/:id/read` | – | marks that message's chat as read |
| GET | `/messages/:id/info` | – | sender only → `{ readBy[], deliveredTo[] }` |

Message object:
```json
{ "id": "...", "conversationId": "...", "senderId": "...", "senderName": "Ali", "type": "text",
  "text": "Hi", "media": null, "replyTo": null, "forwarded": false,
  "reactions": [{ "userId": "...", "emoji": "❤️" }], "editedAt": null, "deleted": false,
  "starred": false, "status": "sent|delivered|read", "call": null, "createdAt": "..." }
```

## Uploads 🔒

| Method | Endpoint | Body | Response |
|---|---|---|---|
| POST | `/uploads` | multipart `file`, optional `duration` (seconds) | `{ media, mediaToken }` |

Send the returned `mediaToken` with a message within 6 hours. Allowed: images (10 MB), videos (50 MB), audio (16 MB), PDF/Office/ZIP/TXT/CSV (50 MB). Types are detected from the file contents.

## Groups 🔒

| Method | Endpoint | Body | Who |
|---|---|---|---|
| POST | `/groups` | multipart/JSON `name, description?, participantIds (JSON array), [image]` | anyone (becomes admin) |
| PUT | `/groups/:id` | `name?, description?, onlyAdminsCanSend?, onlyAdminsCanEdit?, [image]` | admins (or members if editing is open) |
| DELETE | `/groups/:id/image` | – | same as above |
| POST | `/groups/:id/members` | `{ userIds }` | admins |
| DELETE | `/groups/:id/members/:userId` | – | admins |
| POST | `/groups/:id/admins/:userId` | – | admins (promote) |
| DELETE | `/groups/:id/admins/:userId` | – | admins (dismiss; at least one admin remains) |
| POST | `/groups/:id/leave` | – | members (the oldest member becomes admin if needed) |

## Status 🔒

| Method | Endpoint | Body | Notes |
|---|---|---|---|
| POST | `/status` | multipart `type (text|image|video), text?, backgroundColor?, caption?, privacy?, duration?, [media]` | expires after 24 h |
| GET | `/status` | – | `{ mine[], updates[{ user, statuses[], allViewed }] }` |
| GET | `/status/:id` | – | if allowed |
| DELETE | `/status/:id` | – | owner |
| POST | `/status/:id/view` | – | records a view |
| GET | `/status/:id/viewers` | – | owner only |

Audience: `contacts` = people with a private chat with the owner. `everyone` = anyone who shares any chat (private or group) with the owner.

## Notifications 🔒

| Method | Endpoint | Notes |
|---|---|---|
| GET | `/notifications` | `{ notifications, unreadCount }` (latest 50, `?before=` for older) |
| PUT | `/notifications/:id/read` | |
| PUT | `/notifications/read-all` | |
| DELETE | `/notifications/:id` | |
| DELETE | `/notifications` | clear all |

Types: `message, group_message, call_incoming, call_missed, group_added, status`.

## Calls & search 🔒

| Method | Endpoint | Notes |
|---|---|---|
| GET | `/calls` | call history: `{ calls[{ id, type, status, direction, peer, startedAt, duration }] }` |
| GET | `/calls/config` | `{ iceServers, turnConfigured }` for RTCPeerConnection |
| GET | `/search?q=&conversationId=` | `{ chats, groups, users, messages }` – messages only from your chats |
| GET | `/health` | public health check |

---

# Socket.IO events

Connect to the same origin with credentials (the cookie authenticates). API clients/tests can pass `auth: { token }`. Invalid sessions get `connect_error: "unauthorized"`.

Client → server events take an **acknowledgement callback** that receives `{ ok: true, ... }` or `{ ok: false, error }`.

### Connection & presence
| Event | Direction | Payload |
|---|---|---|
| `ready` | S→C | `{ userId }` after the socket has joined its rooms |
| `user:online` | S→C | `{ userId }` (only to contacts, respects privacy) |
| `user:offline` | S→C | `{ userId, lastSeen|null }` |
| `user:updated` | S→C | `{ id, name }` – profile changed (refetch `/users/:id`) |

### Messaging
| Event | Direction | Payload |
|---|---|---|
| `message:send` | C→S | `{ conversationId, type, text?, mediaToken?, replyTo?, clientId? }` → ack `{ message }` |
| `message:new` | S→C | message object (+ `clientId` echo for the sender) |
| `message:delivered` | both | C→S `{ conversationId, messageIds }` · S→C `{ conversationId, updates:[{id,status}] }` |
| `message:read` | both | C→S `{ conversationId }` · S→C `{ conversationId, readerId, updates:[{id,status}] }` |
| `message:edit` | both | C→S `{ messageId, text }` · S→C `{ conversationId, messageId, text, editedAt }` |
| `message:delete` | both | C→S `{ messageId, scope }` · S→C `{ conversationId, messageId, scope }` |
| `message:reaction` | both | C→S `{ messageId, emoji }` · S→C `{ conversationId, messageId, reactions }` |
| `typing:start` / `typing:stop` | both | `{ conversationId, kind: 'typing'|'recording' }` (+ `userId, name` when received) |

### Conversations & groups
| Event | Direction | Payload |
|---|---|---|
| `conversation:updated` | S→C | full conversation (personalised) |
| `conversation:removed` | S→C | `{ id }` – removed from a group / chat deleted |
| `group:join` / `conversation:join` | C→S | `{ conversationId }` – re-join the room (membership is checked) |
| `group:leave` | C→S | `{ conversationId }` – stop live updates (use REST to leave the group) |
| group messages | S→C | delivered through `message:new` (system messages have `type: 'system'`) |

### Calls (WebRTC signaling)
| Event | Direction | Payload |
|---|---|---|
| `call:initiate` | C→S | `{ conversationId, type: 'voice'|'video' }` → ack `{ callId, callee }` |
| `call:incoming` | S→C | `{ callId, type, conversationId, caller }` |
| `call:accept` | both | `{ callId }` |
| `call:reject` | C→S | `{ callId }` |
| `call:offer` / `call:answer` | both | `{ callId, sdp: { type, sdp } }` |
| `call:ice-candidate` | both | `{ callId, candidate }` |
| `call:media-state` | both | `{ callId, audio, video }` (mute / camera indicators) |
| `call:end` | both | C→S `{ callId }` · S→C `{ callId, status, reason, duration }` |

Unanswered calls ring for 45 s and are then recorded as **missed**. A disconnected socket ends its call.

### Notifications & status
| Event | Direction | Payload |
|---|---|---|
| `notification:new` | S→C | notification object |
| `notification:read` | S→C | `{ conversationId }` or `{ all: true }` |
| `status:new` | S→C | `{ userId }` – refresh the status feed |
| `status:viewed` | S→C | `{ statusId, viewer, at }` (to the owner) |
| `status:deleted` | S→C | `{ statusId, userId }` |
