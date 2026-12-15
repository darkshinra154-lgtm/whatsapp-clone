# WhatsApp Features Reference (Chatly Parity Checklist)

A complete, official-documentation–based inventory of WhatsApp features, used as the
development reference for turning Chatly into a full WhatsApp clone. Each item is
marked: ✅ implemented · 🚧 partial · ❌ missing.

## 1. Messaging

| Feature | Status |
|---|---|
| 1-to-1 real-time text + emoji | ✅ |
| Read receipts: sent ✓ / delivered ✓✓ / read (blue) ✓✓ | ✅ |
| Typing & "recording audio" indicators | ✅ |
| Reply (quoted), forward, copy | ✅ |
| Edit message (15 min window) | ✅ |
| Delete for me / for everyone | ✅ |
| Star messages + starred list | ✅ |
| Emoji reactions (any emoji, reaction summary) | ✅ |
| Message info (delivered/read by) | ✅ |
| Paginated history + scroll-to-latest + drafts per chat | ✅ |
| Text formatting: bold `*`, italic `_`, strikethrough `~`, mono ``` | ❌ |
| Bullet & numbered lists, block quotes in composer | ❌ |
| In-chat message translation | ❌ |
| Scheduled messages (send later) | ❌ |
| Pinned messages inside a chat (up to 3, 24h/7d/30d banner) | ❌ |
| Disappearing messages (24h / 7d / 90d, per chat default) | ❌ |
| View once (photos/videos vanish after first open) | ❌ |
| Circular video notes (≤60s, not downloadable) | ❌ |
| Retry failed messages | ✅ |

## 2. Media

| Feature | Status |
|---|---|
| Images, videos, documents, audio with previews + captions | ✅ |
| Upload progress, image viewer, playback, download | ✅ |
| Compression + thumbnails, magic-byte validation, size limits | ✅ |
| HD-quality photo/video sending toggle | ❌ |
| In-chat camera capture | ❌ |
| Photo/video editing before send (crop, draw, caption stickers) | ❌ |
| 2 GB file support without compression | ❌ |
| Voice notes: record, level meter, preview, cancel, speed 1x/1.5x/2x | ✅ |
| Voice-note transcripts | ❌ |
| Media auto-save / storage management screen | ❌ |

## 3. Chats organization

| Feature | Status |
|---|---|
| Archive / unarchive, pin (max 3), mute (8h/1w/always) | ✅ |
| Clear chat, delete chat, filters: All / Unread / Groups | ✅ |
| Global search (chats, groups, people, message text) + in-chat search | ✅ |
| Custom lists (named, with chosen chats) + Favorites list | ❌ |
| Chat lock (password-protected hidden chats folder) | ❌ |
| Export chat (txt with/without media) | ❌ |
| Mark as unread | ❌ |

## 4. Groups & Communities

| Feature | Status |
|---|---|
| Create group (name/picture/description), add/remove members, leave | ✅ |
| Promote/dismiss admins, admin-only send & info-edit settings | ✅ |
| System messages, group delivery/read ticks | ✅ |
| Invite link + QR code | ❌ |
| Join approvals (admin review of join requests) | ❌ |
| Polls (anonymous voting, multiple-choice, end time) | ❌ |
| Events (RSVP, +1, reminders, cover photo, 1:1 and group) | ❌ |
| @mentions and @all (admin-only above 32 members) | ❌ |
| Member tags (per-group labels) | ❌ |
| Reply privately (from group to 1:1) | ❌ |
| Send recent history to new members (up to 30 days) | ❌ |
| Online indicator under group name | ❌ |
| Communities (up to 2000 members / 100 groups, announcements) | ❌ |

## 5. Calls

| Feature | Status |
|---|---|
| 1:1 voice & video calls (WebRTC), ringtone, accept/reject/end | ✅ |
| Mute, camera toggle, switch camera, timer, minimise, reconnect | ✅ |
| Call history + missed-call notifications | ✅ |
| Group calls (up to 32) | ❌ |
| Screen sharing during video calls | ❌ |
| Call links (join even without the app) | ❌ |
| Scheduled calls + call invitations in chat | ❌ |
| Silent group calls (drop in without ringing) | ❌ |
| Reactions / raise hand in calls | ❌ |
| Video filters & backgrounds, zoom | ❌ |
| Silence unknown callers setting | ❌ |

## 6. Status

| Feature | Status |
|---|---|
| Text (colored bg), image, video statuses | ✅ |
| 24h expiry (TTL index + cleanup), viewer list & count, delete | ✅ |
| Progress-bar viewer, tap/arrow navigation, pause | ✅ |
| Rings unseen/seen, reply to status, audience setting | ✅ |
| Voice-note statuses | ❌ |
| Mentions in status + reshare | ❌ |
| Like/reaction on status | ❌ |
| Stickers/GIFs/text overlay editor | ❌ |

## 7. Channels

| Feature | Status |
|---|---|
| Everything | ❌ |
| Follow/unfollow in dedicated Updates tab, muted by default | ❌ |
| Channel directory, private following (number hidden) | ❌ |
| Broadcast posts (text/media/polls/voice), reactions (7 emojis) | ❌ |
| Admin tools: custom stickers, QR code & shareable link | ❌ |
| 30-day message retention, voice transcripts | ❌ |
| Subscriptions (paid) — optional/late | ❌ |

## 8. Privacy & Security

| Feature | Status |
|---|---|
| Last seen/online/profile photo/about visibility (all/contacts/nobody), server-enforced | ✅ |
| Read receipts toggle | ✅ |
| Status audience default | ✅ |
| JWT httpOnly cookie, password reset link, logout everywhere | ✅ |
| Block / report users | ❌ |
| Two-step verification (2FA PIN) | ❌ |
| End-to-end encrypted backups | ❌ |
| App lock (fingerprint/Face ID equivalent) | ❌ |
| Privacy checkup wizard | ❌ |
| Who can add me to groups | ❌ |
| Silence unknown callers | ❌ |
| Security notifications (login alerts) | ❌ |

## 9. Account & devices

| Feature | Status |
|---|---|
| Register/login (email or phone), profile fields, view others' profiles | ✅ |
| Phone-number (OTP) registration & username instead of number | ❌ |
| Linked devices (multi-device sessions manager, up to 4) | ❌ |
| Change number with data transfer | ❌ |
| Account recovery flow | 🚧 (password reset only) |

## 10. Notifications & UX

| Feature | Status |
|---|---|
| In-app notification list, badges, toasts, sound, browser notifications | ✅ |
| Grouped "N new messages" | ✅ |
| Light/dark/system theme, wallpapers, font size, Enter-to-send | ✅ |
| WhatsApp-Web two-pane desktop + mobile tabs + back button | ✅ |
| Highlight notifications in groups (priority alerts) | ❌ |
| Per-chat notification custom sound | ❌ |

## 11. Meta AI (optional, late phase)

| Feature | Status |
|---|---|
| Assistant in chat (text/voice), image creation/editing | ❌ |
| Unread-message summarization | ❌ |
| Incognito AI chat | ❌ |

## 12. Business (late phase)

| Feature | Status |
|---|---|
| Business profile, catalog, labels, quick replies, away messages | ❌ |

## Sources

- whatsapp.com/messaging · whatsapp.com/stayconnected (calls) · whatsapp.com/privacy
- whatsapp.com/security · whatsapp.com/community (groups/communities) · whatsapp.com/status
- whatsapp.com/channels · whatsapp.com/meta-ai · whatsapp.com/business
- WhatsApp Help Center (faq.whatsapp.com)
