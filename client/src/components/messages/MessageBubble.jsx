import { memo, useRef, useState } from 'react';
import { ChevronDown, Star, Forward, Ban, FileText, FileArchive, Download, Phone, Video, PhoneMissed, Play, RotateCcw, Trash2 } from 'lucide-react';
import { useIsMobile, useLongPress } from '../../hooks';
import { Ticks } from './Ticks';
import AudioPlayer from './AudioPlayer';
import MessageActions from './MessageActions';
import { ProgressBar } from '../common/ui';
import { callLabel, colorFor, formatBytes, formatTime, isEmojiOnly, linkifyParts, messagePreview } from '../../utils/format';

function RichText({ text }) {
  return linkifyParts(text).map((p, i) =>
    typeof p === 'string' ? (
      p
    ) : (
      <a key={i} href={p.href} target="_blank" rel="noopener noreferrer" className="break-all text-[#027eb5] underline dark:text-tick" onClick={(e) => e.stopPropagation()}>
        {p.href}
      </a>
    )
  );
}

function ReplyQuote({ reply, meId, onJump }) {
  if (!reply) return null;
  const name = reply.senderId === meId ? 'You' : reply.senderName;
  return (
    <button onClick={() => onJump(reply.id)} className="mb-1 flex w-full overflow-hidden rounded-md bg-quote text-left" style={{ borderLeft: `4px solid ${colorFor(reply.senderId)}` }}>
      <div className="min-w-0 flex-1 px-2 py-1.5">
        <div className="truncate text-[12.8px] font-medium" style={{ color: colorFor(reply.senderId) }}>
          {name}
        </div>
        <div className="line-clamp-2 text-[13px] text-ink-2">{reply.deleted ? 'This message was deleted' : messagePreview({ ...reply, media: reply.media }, meId) || reply.text}</div>
      </div>
      {reply.media?.thumbnailUrl && <img src={reply.media.thumbnailUrl} alt="" className="h-14 w-14 object-cover" />}
    </button>
  );
}

function DocumentCard({ media, mine }) {
  const ext = (media.fileName?.split('.').pop() || '').toUpperCase().slice(0, 4);
  const Icon = /ZIP/.test(ext) ? FileArchive : FileText;
  return (
    <a
      href={media.url}
      download={media.fileName}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className={`flex w-[270px] max-w-full items-center gap-3 rounded-md p-2.5 ${mine ? 'bg-black/5 dark:bg-black/20' : 'bg-quote'}`}
    >
      <Icon size={34} className={ext === 'PDF' ? 'text-red-500' : 'text-sky-600'} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-[14px]">{media.fileName}</div>
        <div className="text-[11.5px] text-ink-2">
          {ext} · {formatBytes(media.size)}
        </div>
      </div>
      <Download size={20} className="shrink-0 text-icon" />
    </a>
  );
}

function MessageBubble({ message: m, conversation, mine, first, meId, highlight, onAction }) {
  const isMobile = useIsMobile();
  const [menuOpen, setMenuOpen] = useState(false);
  const longPress = useLongPress(() => !m.deleted && !m.pending && setMenuOpen(true));
  const group = conversation.type === 'group';
  const bubbleRef = useRef(null);
  const onJump = (id) => {
    const el = document.querySelector(`[data-mid="${id}"]`);
    if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    else onAction('jump', { id });
  };

  // ----- system & call messages -----
  if (m.type === 'system') {
    return (
      <div data-mid={m.id} className="my-2 flex justify-center">
        <span className="max-w-[85%] rounded-lg bg-system px-3 py-1.5 text-center text-[12.5px] text-system-ink shadow-sm">{m.text}</span>
      </div>
    );
  }
  if (m.type === 'call') {
    const missed = ['missed', 'busy', 'rejected'].includes(m.call?.status) && !mine;
    const Icon = missed ? PhoneMissed : m.call?.callType === 'video' ? Video : Phone;
    return (
      <div data-mid={m.id} className="my-2 flex justify-center">
        <span className={`flex items-center gap-2 rounded-lg bg-panel px-3 py-1.5 text-[13px] shadow-sm ${missed ? 'text-danger' : 'text-ink-2'}`}>
          <Icon size={15} /> {callLabel(m.call, mine)} · {formatTime(m.createdAt)}
        </span>
      </div>
    );
  }

  const media = m.media;
  const hasVisual = !m.deleted && (m.type === 'image' || m.type === 'video') && media;
  const emojiOnly = m.type === 'text' && !m.deleted && !m.replyTo && isEmojiOnly(m.text);
  const reactions = Object.entries((m.reactions || []).reduce((acc, r) => ({ ...acc, [r.emoji]: [...(acc[r.emoji] || []), r.userId] }), {}));
  const myReaction = (m.reactions || []).find((r) => r.userId === meId)?.emoji;
  const senderName = m.senderName || conversation.participants.find((p) => p.id === m.senderId)?.name || 'Unknown';
  const sender = conversation.participants.find((p) => p.id === m.senderId) || { id: m.senderId, name: senderName };

  const meta = (
    <span className={`ml-2 inline-flex translate-y-1 items-center gap-1 align-bottom text-[11px] whitespace-nowrap ${hasVisual && !m.text ? 'text-white' : 'text-ink-2'}`}>
      {m.starred && <Star size={11} fill="currentColor" />}
      {m.editedAt && !m.deleted && <span>Edited</span>}
      {formatTime(m.createdAt)}
      {mine && !m.deleted && <Ticks status={m.status} />}
    </span>
  );

  return (
    <div data-mid={m.id} className={`group flex ${mine ? 'justify-end' : 'justify-start'} ${first ? 'mt-2.5' : 'mt-0.5'} ${highlight ? 'msg-highlight' : ''}`}>
      <div className={`relative flex max-w-[88%] flex-col sm:max-w-[75%] lg:max-w-[65%] ${mine ? 'items-end' : 'items-start'}`}>
        <div
          {...(isMobile ? longPress : {})}
          onContextMenu={(e) => {
            if (m.deleted || m.pending) return;
            e.preventDefault();
            setMenuOpen(true);
          }}
          ref={bubbleRef}
          onDoubleClick={() => !isMobile && !m.deleted && !m.pending && onAction('react', m, '❤️')}
          className={`relative min-w-[90px] rounded-lg shadow-[0_1px_0.5px_rgba(11,20,26,.13)] ${isMobile ? 'no-select' : ''} ${
            emojiOnly ? 'bg-transparent shadow-none' : mine ? 'bg-bubble-out' : 'bg-bubble-in'
          } ${first && !emojiOnly ? (mine ? 'rounded-tr-none' : 'rounded-tl-none') : ''} ${hasVisual ? 'p-1' : 'px-2 pt-1.5 pb-2'}`}
        >
          {first && !emojiOnly && (
            <span
              className={`absolute top-0 h-3 w-2 ${mine ? '-right-2 bg-bubble-out [clip-path:polygon(0_0,100%_0,0_100%)]' : '-left-2 bg-bubble-in [clip-path:polygon(0_0,100%_0,100%_100%)]'}`}
            />
          )}

          {!m.deleted && !m.pending && !isMobile && (
            <button
              onClick={() => setMenuOpen(true)}
              aria-label="Message options"
              className={`absolute top-0.5 right-0.5 z-[2] grid h-6 w-7 place-items-center rounded-tr-lg rounded-bl-2xl opacity-0 transition group-hover:opacity-100 ${hasVisual ? 'bg-gradient-to-bl from-black/40 to-transparent text-white' : mine ? 'bg-bubble-out text-ink-2' : 'bg-bubble-in text-ink-2'}`}
            >
              <ChevronDown size={18} />
            </button>
          )}

          {group && !mine && first && (
            <div className={`truncate text-[12.8px] font-medium ${hasVisual ? 'px-1.5 pt-0.5' : ''}`} style={{ color: colorFor(m.senderId) }}>
              {senderName}
            </div>
          )}
          {m.forwarded && !m.deleted && (
            <div className={`flex items-center gap-1 text-[12px] text-ink-2 italic ${hasVisual ? 'px-1.5' : ''}`}>
              <Forward size={13} /> Forwarded
            </div>
          )}
          {!m.deleted && <ReplyQuote reply={m.replyTo} meId={meId} onJump={onJump} />}

          {m.deleted ? (
            <span className="text-[14px] text-ink-2 italic">
              <Ban size={14} className="mr-1 inline -translate-y-px" />
              {mine ? 'You deleted this message' : 'This message was deleted'}
              {meta}
            </span>
          ) : (
            <>
              {m.type === 'image' && media && (
                <button onClick={() => !m.pending && onAction('view', m)} className="relative block overflow-hidden rounded-md" style={{ aspectRatio: media.width && media.height ? `${media.width}/${media.height}` : undefined }}>
                  <img src={media.thumbnailUrl || media.url} alt={m.text || 'Photo'} loading="lazy" className="max-h-[340px] w-[280px] max-w-full object-cover sm:w-[330px]" />
                  {!m.text && <span className="absolute right-1.5 bottom-1 rounded-full bg-black/25 px-1.5">{meta}</span>}
                </button>
              )}
              {m.type === 'video' && media && (
                <div className="relative overflow-hidden rounded-md">
                  <video src={media.url} controls preload="metadata" playsInline className="max-h-[340px] w-[280px] max-w-full bg-black sm:w-[330px]" />
                  {!m.text && <span className="pointer-events-none absolute top-1.5 right-1.5 rounded-full bg-black/30 px-1.5">{meta}</span>}
                  {m.pending && (
                    <span className="absolute inset-0 grid place-items-center bg-black/30 text-white">
                      <Play size={36} />
                    </span>
                  )}
                </div>
              )}
              {(m.type === 'voice' || m.type === 'audio') && media && <AudioPlayer src={media.url} duration={media.duration} voice={m.type === 'voice'} sender={sender} mine={mine} />}
              {m.type === 'document' && media && <DocumentCard media={media} mine={mine} />}

              {m.pending && media && (
                <div className="mt-1.5 px-1">
                  <ProgressBar value={m.progress} />
                </div>
              )}

              {m.text ? (
                <div className={`break-words whitespace-pre-wrap ${emojiOnly ? 'text-5xl leading-tight' : 'leading-[1.35]'} ${hasVisual ? 'px-1.5 pt-1 pb-1' : ''}`}>
                  <RichText text={m.text} />
                  {emojiOnly ? <div className="mt-1 text-right text-[11px] leading-none">{meta}</div> : meta}
                </div>
              ) : !hasVisual ? (
                <div className="text-right">{meta}</div>
              ) : null}
            </>
          )}
        </div>

        {m.failed && (
          <div className="mt-1 flex items-center gap-3 text-xs text-danger">
            <span>Not sent</span>
            <button onClick={() => onAction('retry', m)} className="flex items-center gap-1 font-medium hover:underline">
              <RotateCcw size={12} /> Retry
            </button>
            <button onClick={() => onAction('discard', m)} className="flex items-center gap-1 hover:underline">
              <Trash2 size={12} /> Remove
            </button>
          </div>
        )}

        {reactions.length > 0 && !m.deleted && (
          <div className={`relative z-[1] -mt-1.5 flex gap-0.5 rounded-full border border-line bg-panel px-1.5 py-0.5 text-sm shadow-sm ${mine ? 'mr-2' : 'ml-2'}`}>
            {reactions.map(([emoji, users]) => (
              <button key={emoji} onClick={() => onAction('react', m, emoji)} title={users.length > 1 ? `${users.length} reactions` : ''} className={`rounded-full px-0.5 ${myReaction === emoji ? 'bg-brand/15' : ''}`}>
                {emoji}
                {users.length > 1 && <span className="ml-0.5 text-[11px] text-ink-2">{users.length}</span>}
              </button>
            ))}
          </div>
        )}

        {menuOpen && <MessageActions message={m} mine={mine} anchorRef={bubbleRef} myReaction={myReaction} onClose={() => setMenuOpen(false)} onAction={onAction} />}
      </div>
    </div>
  );
}

export default memo(MessageBubble);
