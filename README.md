# 💬 Chatly – WhatsApp-inspired Real-Time Messaging App

A full-stack messaging application (semester project) with real-time chat, groups, media sharing, voice messages, 24-hour status updates, notifications and **WebRTC voice/video calls**. It works on desktop, tablet and mobile browsers, in light and dark mode.

> Chatly has its own name and logo. It copies WhatsApp's *experience*, not its proprietary assets.

**Stack:** React 19 + Vite + Tailwind CSS 4 · Node.js + Express 5 · MongoDB + Mongoose · Socket.IO · WebRTC

## 🎬 Demo video

[![Chatly demo video (2:41)](docs/demo_thumbnail.jpg)](https://github.com/fat2004med/whatsapp_clone/releases/download/v1.0.0/Chatly_Demo.mp4)

**[▶ Watch the demo (MP4, 1080p, 2:41)](https://github.com/fat2004med/whatsapp_clone/releases/download/v1.0.0/Chatly_Demo.mp4)** ·
[English subtitles (SRT)](https://github.com/fat2004med/whatsapp_clone/releases/download/v1.0.0/Chatly_Demo.srt) ·
[Release v1.0.0](https://github.com/fat2004med/whatsapp_clone/releases/tag/v1.0.0)

The video shows the real app on a laptop and a phone side by side: sign-up, real-time chat with read receipts, message actions, photos, files and voice messages, groups, status updates, video calls, search, notifications and dark mode. The narration is an AI-generated version of my own voice.

---

## 📑 Contents
1. [Features](#-features)
2. [Project structure](#-project-structure)
3. [Requirements](#-requirements)
4. [Database setup (MongoDB)](#-database-setup-mongodb)
5. [Installation & running on Windows](#-installation--running-windows-1011)
6. [Testing on your phone](#-testing-on-your-phone)
7. [Calls, STUN & TURN](#-calls-stun--turn)
8. [Running the tests](#-running-the-tests)
9. [Production build & deployment](#-production-build--deployment)
10. [Architecture](#-architecture)
11. [Security](#-security)
12. [Known limitations](#-known-limitations)
13. [Troubleshooting](#-troubleshooting)

Full REST and Socket.IO reference: **[docs/API.md](docs/API.md)**

---

## ✨ Features

| Module | What works |
|---|---|
| **Authentication** | Register (name, email, phone, password, confirm, optional photo) · login with **email or phone** · JWT in an **httpOnly cookie** · logout · **logout from all devices** · forgot password + **time-limited reset link** (15 min, single use) · change password · protected routes |
| **Profile** | Photo, name, username, phone, email, about, online status, last seen, member-since date · view other users' profiles |
| **Privacy** | Last seen / online / profile photo / about: *Everyone · My contacts · Nobody* · read receipts on/off · default status audience. Enforced **on the server**. |
| **1-to-1 chat** | Real-time text & emoji · timestamps · **sent ✓ / delivered ✓✓ / read (blue) ✓✓** · typing & "recording audio" indicators · online/last seen · unread counters · date separators · **paginated history** (infinite scroll) · scroll-to-latest · history persists after refresh · drafts kept per chat |
| **Message actions** | Reply (quoted) · forward (up to 5 chats) · edit (15 min) · delete for me / for everyone (2 days) · copy · ⭐ star + starred list · emoji reactions · message info (who read/received) · retry failed messages |
| **Groups** | Create with name, picture, description · add / remove members · leave · promote / dismiss admins · admin-only settings (*only admins can send*, *only admins can edit info*) · member list · system messages ("Ali added Sara") · delivery/read ticks for groups |
| **Media** | Images (JPG/PNG/WEBP/GIF), videos (MP4/WebM/MOV), PDF, DOC/DOCX, XLS/XLSX, PPT/PPTX, ZIP, TXT/CSV, audio · previews with captions · **upload progress** · image viewer · video & audio playback · document download · **magic-byte validation** · size limits · images compressed + thumbnails (sharp) · optional **Cloudinary** |
| **Voice messages** | Record via MediaRecorder · live level meter & timer · stop / cancel / **preview** / send · player with seek, duration and 1×/1.5×/2× speed |
| **Calls** | **1-to-1 voice and video calls (WebRTC)** · incoming call screen with ringtone · accept / reject / end · mute · camera on/off · switch camera · call timer · minimise · reconnect & "connection lost" handling · missed-call notifications · **call history** |
| **Status** | Text (coloured background), image and video statuses · viewer with progress bars, tap/arrow navigation, pause · rings for unseen/seen · viewer list & count · delete · reply to a status · audience setting · **expires after 24 h** (MongoDB TTL index + cleanup job) |
| **Search** | Debounced global search: chats, groups, people (name/username, exact email/phone) and **message text** – only in your own chats · in-chat search · click a result to jump to the message |
| **Notifications** | In-app list with unread badge, timestamps, mark read / all read, remove, clear · grouped "3 new messages" · toasts · sound · **browser notifications** (with permission) for messages, group messages, missed calls, group invites |
| **Chat management** | Archive / unarchive · pin (max 3) / unpin · mute (8 h / 1 week / always) / unmute · clear chat · delete chat (for you) · filters: All / Unread / Groups |
| **Settings** | Profile · privacy · notifications · **light / dark / system theme** · 8 chat wallpapers · font size · Enter-to-send · change password · log out / log out everywhere |
| **UI/UX** | WhatsApp-Web-style two-pane desktop layout + nav rail · mobile single-screen with bottom tabs and back button (Android back button works) · long-press bottom sheet on phones · skeleton loaders · empty and error states · confirm dialogs · toasts · lazy-loaded routes |

---

## 📁 Project structure

```
chatly/
├── package.json            # root scripts: install:all, dev, build, start, test, lint
├── README.md
├── docs/API.md             # REST + Socket.IO documentation
├── server/                 # Node.js + Express + Socket.IO API
│   ├── server.js           # entry: DB connect → HTTP server → Socket.IO
│   ├── app.js              # Express app: security middleware, routes, static files
│   ├── config/             # env.js (all settings), db.js (MongoDB)
│   ├── models/             # User, Conversation, Message, Status, Notification, Call
│   ├── controllers/        # auth, users, conversations, messages, groups, status, misc
│   ├── routes/index.js     # every REST endpoint + validation
│   ├── middleware/         # auth, validate (zod), sanitize, rateLimit, upload, error
│   ├── services/           # business logic: messages, conversations, media, storage, notifications, status…
│   ├── sockets/            # index (auth, presence), chat.js, call.js (WebRTC signaling)
│   ├── utils/              # validators (zod), fileType (magic bytes), tokens, AppError
│   ├── scripts/seed.js     # optional demo accounts
│   ├── tests/              # node:test + supertest + socket.io-client integration tests
│   └── uploads/            # local media storage (git-ignored)
└── client/                 # React + Vite + Tailwind
    └── src/
        ├── App.jsx / main.jsx
        ├── pages/          # Login, Register, ForgotPassword, ResetPassword, ChatPage
        ├── layouts/        # AuthLayout
        ├── context/        # Auth, Theme, UI (toasts/dialogs), Socket, Chat, Notification, Call (WebRTC)
        ├── components/
        │   ├── common/     # Avatar, Button, Modal, Menu, Toggle, Skeleton…
        │   ├── sidebar/    # chat list, search, new chat, starred, notifications
        │   ├── chat/       # ChatWindow, header, message list, composer, info drawer, modals
        │   ├── messages/   # bubble, actions menu, audio player, ticks
        │   ├── groups/     # new group, user picker
        │   ├── status/     # status list, viewer, composer
        │   ├── calls/      # call screen, call history
        │   └── settings/   # settings pages
        ├── hooks/          # useDebounce, useVoiceRecorder, useLongPress, useMediaQuery
        ├── services/       # api.js (axios), socket.js
        ├── utils/          # formatting, emoji list, sounds
        └── test/           # Vitest + React Testing Library
```

---

## 🧰 Requirements

| Tool | Version | Notes |
|---|---|---|
| **Node.js** | 22 LTS or newer | https://nodejs.org (includes npm) |
| **MongoDB** | 6+ (local) **or** MongoDB Atlas (free) | see next section |
| Browser | Chrome, Edge, Firefox or Safari (recent) | calls & voice notes need **HTTPS or localhost** |
| Git (optional) | any | |

Docker, Redis and paid APIs are **not** required.

---

## 🍃 Database setup (MongoDB)

Choose **one** option.

### Option A – MongoDB on your Windows PC
1. Download **MongoDB Community Server** (MSI): https://www.mongodb.com/try/download/community
2. Run the installer → *Complete* → keep **"Install MongoD as a Service"** ticked. Installing **MongoDB Compass** is optional (it's a GUI for viewing your data).
3. MongoDB now runs automatically at `mongodb://127.0.0.1:27017`. Keep this in `server/.env`:
   ```
   MONGODB_URI=mongodb://127.0.0.1:27017/chatly
   ```

### Option B – MongoDB Atlas (cloud, free)
1. Create an account at https://www.mongodb.com/atlas and a **free M0 cluster**.
2. *Database Access* → add a user and password. *Network Access* → **Add IP address** → *Allow access from anywhere* (`0.0.0.0/0`) for testing.
3. *Connect* → *Drivers* → copy the connection string, add the database name `chatly` and put it in `server/.env`:
   ```
   MONGODB_URI=mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/chatly?retryWrites=true&w=majority
   ```

Collections and indexes (unique, compound, TTL) are created automatically when the server starts. You don't need any manual database initialisation.

---

## 🚀 Installation & running (Windows 10/11)

Open **PowerShell** or **Command Prompt** in the `chatly` folder. In VS Code: *File → Open Folder → chatly*, then *Terminal → New Terminal*.

```powershell
# 1. Install all dependencies (root + server + client)
npm run install:all

# 2. Create the server configuration file
copy server\.env.example server\.env
#    → open server\.env and set MONGODB_URI and JWT_SECRET
#    Generate a strong secret with:
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

# 3. (optional) create 3 demo accounts – prints the password
npm run seed
#    or choose the password:  npm run seed -- --password=Demo12345

# 4. Start backend + frontend together
npm run dev
```

Open **http://localhost:5173** 🎉

- API: `http://localhost:5000` (the Vite dev server forwards `/api`, `/uploads` and `/socket.io` to it)
- To try chatting, open a **second browser or an Incognito window**, register (or log in) as another user, then press the **New chat** button.
- Without SMTP configured, **password-reset links are printed in the server terminal** and also shown on the "Forgot password" page in development.

On Mac/Linux use `cp server/.env.example server/.env` instead of `copy`.

You can also run the two parts separately:
```powershell
cd server ; npm run dev      # API with nodemon (auto-restart)
cd client ; npm run dev      # React app with hot reload
```

---

## 📱 Testing on your phone

1. Connect the phone and computer to the **same Wi-Fi**.
2. Run `npm run dev`. Vite prints a **Network** address, e.g. `http://192.168.1.5:5173`. Open it on the phone.
3. If it doesn't load, allow **Node.js** through Windows Firewall (Private networks).

**Voice messages and calls need HTTPS on phones** (browsers only allow the microphone and camera on `https://` or `localhost`). Enable the built-in self-signed HTTPS:

```powershell
copy client\.env.example client\.env
# edit client\.env →  VITE_HTTPS=true
npm run dev
```
Open `https://192.168.1.5:5173` on the phone and accept the certificate warning (*Advanced → Proceed*).

---

## 📞 Calls, STUN & TURN

- Calls are **1-to-1** (voice or video) using **WebRTC**. Audio and video go **directly between the two browsers**, encrypted with DTLS-SRTP. The server only relays the signaling messages (offer, answer, ICE candidates) over Socket.IO, and stores the call history.
- **STUN** (Google's public servers by default) lets peers find their public address. This works on most home networks and between two tabs/devices on the same Wi-Fi.
- Some networks (mobile data with carrier-grade NAT, corporate or university Wi-Fi) block direct connections. There you need a **TURN relay server**. Chatly then shows *"Could not connect – a TURN server may be required"*. **Calls are not guaranteed to work everywhere without TURN.**
- To add TURN, use a free/low-cost provider (for example Metered.ca "Open Relay", Twilio, Xirsys) or self-host **coturn**, then set in `server/.env`:
  ```
  TURN_URLS=turn:your.turn.server:3478,turns:your.turn.server:5349
  TURN_USERNAME=...
  TURN_CREDENTIAL=...
  ```
- **How to test a call:** log in as two users in two browsers (e.g. Chrome + Edge, or a laptop + a phone using HTTPS). Open their chat → press 📞 or 🎥 → accept on the other side.
- Group calls are **not** implemented (see limitations).

---

## 🧪 Running the tests

```powershell
npm test               # everything
npm run test:server    # backend integration tests
npm run test:client    # frontend unit/component tests (Vitest + React Testing Library)
npm run lint           # ESLint for both projects
```

**Backend tests** (`server/tests`, Node's built-in test runner + Supertest + socket.io-client) start a **temporary in-memory MongoDB** through `mongodb-memory-server`. It downloads a MongoDB binary (~100 MB) on the first run, so an internet connection is needed. To use your own database instead:
```powershell
$env:TEST_MONGODB_URI="mongodb://127.0.0.1:27017/chatly_test"; npm run test:server
```
⚠ The test database is **dropped** before and after each test file. Never point it at your real data.

What the backend tests cover:
- **Auth:** register, duplicates, validation, login (email & phone), wrong password, NoSQL-injection attempt, protected routes, logout-all, reset-password flow, change password, privacy filtering
- **Messaging:** socket auth, real-time send/receive, persistence, delivered/read receipts, typing, edit/react/star/reply/delete, forward, pagination, outsiders blocked (REST, sockets, search), chat management, notifications
- **Groups/media/status:** full group lifecycle and permissions, new members don't see old messages, admin-only sending, valid image upload, rejected HTML/EXE and stolen media tokens, status visibility/viewers/deletion/expiry
- **Calls:** initiate → incoming → accept → offer/answer/ICE relay → end with duration, reject, third-party hijack blocked, offline user → missed call + notification
- **Security:** login rate limiting, security headers, query-operator rejection

**Manual checklist** (things that need real devices): voice recording on Chrome + Safari, a video call on two devices, browser notifications while the tab is hidden, and the mobile layout on a real phone.

---

## 🌐 Production build & deployment

The Express server can serve the built React app, so **one service** hosts everything (simplest, and avoids cross-site cookies).

```powershell
npm run build                 # builds client/dist
# in server\.env:  NODE_ENV=production, strong JWT_SECRET, CLIENT_URL=https://your-domain
npm start                     # serves API + React app on PORT
```

**Example: Render.com (free tier) + MongoDB Atlas**
1. Push the project to GitHub (`.env` files are git-ignored – never commit secrets).
2. Render → *New Web Service* → pick the repo.
   - Build command: `npm run install:all && npm run build`
   - Start command: `npm start`
3. Environment variables: `NODE_ENV=production`, `MONGODB_URI` (Atlas), `JWT_SECRET`, `CLIENT_URL=https://<your-app>.onrender.com`, `TRUST_PROXY=true`, Cloudinary keys (recommended – free hosts usually have temporary disks), optional SMTP and TURN.
4. Render provides HTTPS automatically. That's required for secure cookies, calls and voice notes.

If you deploy the frontend separately (e.g. on Vercel), set `VITE_API_URL`/`VITE_SOCKET_URL` in the client, `CLIENT_URL` + `COOKIE_SAMESITE=none` on the server, and use HTTPS on both.

---

## 🏗 Architecture

```
 Browser (React)                                  Node.js server                          MongoDB
┌──────────────────────┐  HTTPS REST (axios)   ┌─────────────────────────────┐        ┌──────────────┐
│ Contexts: Auth, Chat,│ ────────────────────► │ Express routes → validation │ ─────► │ users        │
│ Notification, Call   │                       │ → controllers → services    │        │ conversations│
│                      │  WebSocket (Socket.IO)│                             │        │ messages     │
│ live messages, ticks,│ ◄───────────────────► │ Socket.IO: rooms user:<id>, │        │ statuses(TTL)│
│ typing, presence     │                       │ conv:<id>; call signaling   │        │ notifications│
└──────────┬───────────┘                       └─────────────────────────────┘        │ calls        │
           │  WebRTC audio/video (peer-to-peer, STUN/TURN)                             └──────────────┘
           └──────────────────────────► other browser
```

- **Rooms:** every socket joins `user:<id>` (all of a user's devices) and `conv:<id>` for each chat. **Room membership is the authorisation** for real-time events: the server only joins you to rooms of chats you belong to.
- **Message flow:** the client adds an optimistic message (🕓) → `message:send` with an acknowledgement → the server validates membership and permissions, saves to MongoDB, updates the conversation → broadcasts `message:new` to `conv:<id>` → it is marked *delivered* for online recipients → when the recipient opens the chat, `message:read` updates the ticks to blue.
- **Reconnection:** on reconnect the client reloads the chat list and the open chat, and the server marks everything received while offline as delivered.
- **Data model** (see `server/models`): `User` (unique email/phone/username, privacy, notification settings, preferences, tokenVersion) · `Conversation` (participants, admins, per-member settings: pin/archive/mute/clear/joinedAt, lastMessage) · `Message` (type, text, media metadata, replyTo, forwardedFrom, reactions, editedAt, deletedFor, deletedForEveryone, deliveredTo[], readBy[], starredBy[]) · `Status` (TTL on `expiresAt`) · `Notification` (TTL 30 days) · `Call`.
- **Indexes:** `{conversation, _id}` for pagination, `{participants, lastMessageAt}` for the chat list, unique `privateKey` (one private chat per pair), TTL indexes for statuses and old notifications.

---

## 🔐 Security

- Passwords hashed with **bcrypt** (12 rounds); never returned by the API
- **JWT in an httpOnly, SameSite cookie** (Secure in production); a `Bearer` header is also accepted for Postman/Thunder Client
- **Token revocation:** `tokenVersion` – logout-all, password change and reset invalidate every old token and disconnect sockets
- Password reset: random 256-bit token, only its **SHA-256 hash** is stored, expires in 15 minutes, single use, same response whether or not the email exists
- **Authenticated Socket.IO** connections; the sender is always taken from the session (no spoofing); payloads validated with **zod**; per-socket message rate limit
- **Authorization:** every chat, message, group, status and file request checks membership or ownership; outsiders get 404
- **Input validation** with zod on every route; **NoSQL-injection protection** (operator keys stripped or rejected, typed inputs)
- **Helmet** security headers (+ CSP in production), **CORS** limited to `CLIENT_URL`, **rate limiting** (auth: 30 / 15 min, API: 600 / min, uploads: 40 / min)
- **Uploads:** real type detected from file bytes (client MIME not trusted), allow-list of types, per-type size limits, images re-encoded with sharp (also strips EXIF/GPS), random file names, files served **only to logged-in users** with `nosniff` and forced download for non-media
- Media attached to messages must come from a **signed, user-bound upload token**
- Safe error responses (no stack traces or internals); secrets only in `.env`

**Encryption note:** Chatly uses HTTPS/WSS in transit (in production) and WebRTC encryption for calls. It does **not** implement WhatsApp-style **end-to-end encryption** of messages: the server can read stored messages. Real E2EE would need a reviewed protocol (for example the Signal protocol via an established library) and is listed as future work.

---

## ⚠ Known limitations

| Item | Status |
|---|---|
| Group voice/video calls | Not implemented (1-to-1 only). Needs an SFU media server such as mediasoup or LiveKit. |
| End-to-end message encryption | Not implemented (see Security). |
| Calls on restrictive networks | Need a TURN server (configurable, not included). |
| Push notifications when the browser is fully closed | Not implemented. Browser notifications work while Chatly is open in a tab (even in the background). Would need a Service Worker + Web Push (VAPID). |
| Email delivery | Requires SMTP settings; otherwise reset links are printed in the server console. |
| Video thumbnails/compression | Videos are validated and stored as-is (no ffmpeg). Images are compressed with thumbnails. |
| Blocking users, disappearing messages, polls, stickers | Not implemented. |
| Horizontal scaling | One server instance (Socket.IO presence is in memory). Multiple instances would need the Socket.IO Redis adapter. |

---

## 🧯 Troubleshooting

| Problem | Fix |
|---|---|
| `MongooseServerSelectionError` / `ECONNREFUSED 127.0.0.1:27017` | MongoDB isn't running. Windows: *Services* → start **MongoDB Server**, or use Atlas. Check `MONGODB_URI`. |
| Atlas: `bad auth` or timeout | Check the username/password in the URI (URL-encode special characters) and *Network Access* (allow your IP). |
| `EADDRINUSE :5000` or `:5173` | Another copy is running. Close it, or change `PORT` in `server/.env` (and `VITE_PROXY_TARGET` in `client/.env`). |
| "Cannot reach the server" in the app | The backend isn't running or crashed – check the server terminal. |
| Logged out immediately / 401 loops | Clear cookies for localhost. Make sure you open the app via the Vite URL (5173) in development. |
| Microphone/camera not allowed | Use `localhost` or HTTPS (`VITE_HTTPS=true`). Allow permissions in the browser's site settings. |
| Call stuck on "Connecting…" | Network blocks peer-to-peer → configure TURN (see Calls section). Try both devices on the same Wi-Fi. |
| `npm install` fails on `sharp` | Use Node 22+ (64-bit). Delete `node_modules` and run `npm install` again. |
| Tests can't download MongoDB | Set `TEST_MONGODB_URI` to a local MongoDB test database (see Tests). |

---

*Chatly is an educational project and is not affiliated with WhatsApp or Meta.*
