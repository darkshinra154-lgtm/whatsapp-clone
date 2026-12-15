# Chatly → WhatsApp Clone Roadmap

Ordered by (1) finishing the core WhatsApp experience, (2) WhatsApp parity modules,
(3) advanced/optional. UI foundation (WhatsApp-faithful design system, bubbles,
layout, settings) ships first because every later feature lands inside it.

## Phase 0 — WhatsApp-faithful UI rebuild (this PR)

- [x] Design tokens: WhatsApp color palette (light + dark), typography, spacing
- [x] WhatsApp Web layout: left nav rail, chat list pane, chat pane, right info drawer
- [x] Chat bubbles: WhatsApp shapes, tails, colors, ticks, reply preview, reactions
- [x] Composer: emoji / attach / camera / mic button order and behavior
- [x] Chat list rows: avatar, name, last message preview, time, ticks, unread pill
- [x] Tabs: Chats / Status / Channels / Communities / Calls / Settings (mobile bottom tabs)
- [x] Status, Calls, Settings screens restyled to WhatsApp layouts
- [x] Auth pages (login/register) in WhatsApp visual language
- [x] Client scaffolding restored (vite + tailwind 4 + entry files) so the app builds

## Phase 1 — Core messaging gaps

- [ ] Text formatting (bold/italic/strike/mono, lists, quotes) with live preview
- [ ] Message pinning in chat (24h/7d/30d banner)
- [ ] Disappearing messages (24h/7d/90d) + per-chat default + countdown icon
- [ ] View once media
- [ ] Scheduled messages
- [ ] In-chat translation
- [ ] Block & report users
- [ ] Export chat
- [ ] Mark as unread

## Phase 2 — Groups to WhatsApp level

- [ ] Group invite link + QR code
- [ ] Join approvals
- [ ] Polls (create/vote/close, anonymous option)
- [ ] Events (RSVP, reminders, cover)
- [ ] @mentions + @all, member tags
- [ ] Reply privately
- [ ] History for new members
- [ ] Online indicator under group name

## Phase 3 — Calls to WhatsApp level

- [ ] Group calls (mesh → SFU migration path)
- [ ] Screen sharing
- [ ] Call links
- [ ] Silence unknown callers
- [ ] Scheduled calls, reactions/raise hand (stretch)

## Phase 4 — Platform modules

- [ ] Channels: follow, directory, broadcast posts, reactions, QR growth
- [ ] Communities: subgroups + announcement group
- [ ] Linked devices manager
- [ ] Chat lock (locked chats folder)
- [ ] Custom lists + favorites

## Phase 5 — Security & advanced

- [ ] Two-step verification
- [ ] Privacy checkup wizard
- [ ] Voice-note transcripts (speech-to-text)
- [ ] HD media mode + in-chat camera
- [ ] Encrypted backups
- [ ] Meta AI assistant (optional) / Business features (optional)
