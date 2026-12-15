import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Smile, Paperclip, Send, Mic, X, Image as ImageIcon, FileText, Headphones, Camera, Trash2, Square, Pencil, Play, Pause } from 'lucide-react';
import { useChatActions } from '../../context/ChatContext';
import { useTheme } from '../../context/ThemeContext';
import { useUI } from '../../context/UIContext';
import { useAuth } from '../../context/AuthContext';
import { useVoiceRecorder, useIsMobile } from '../../hooks';
import { IconButton, Menu } from '../common/ui';
import { colorFor, formatDuration, messagePreview } from '../../utils/format';
import AttachmentPreview from './AttachmentPreview';

const EmojiPicker = lazy(() => import('./EmojiPicker'));

function VoicePreview({ blob, seconds }) {
  const [url] = useState(() => URL.createObjectURL(blob));
  const audio = useRef(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return (
    <div className="flex flex-1 items-center gap-2 rounded-full bg-input px-3 py-2">
      <button
        onClick={() => (audio.current.paused ? audio.current.play() : audio.current.pause())}
        aria-label={playing ? 'Pause preview' : 'Play preview'}
        className="text-icon"
      >
        {playing ? <Pause size={22} /> : <Play size={22} />}
      </button>
      <span className="text-sm text-ink-2">Voice message · {formatDuration(seconds)}</span>
      <audio ref={audio} src={url} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
    </div>
  );
}

export default function Composer({ conversation, replyTo, onCancelReply, editing, onCancelEdit }) {
  const chat = useChatActions();
  const ui = useUI();
  const { user } = useAuth();
  const { enterToSend } = useTheme();
  const isMobile = useIsMobile();
  const [text, setText] = useState(() => sessionStorage.getItem(`draft:${conversation.id}`) || '');
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [pending, setPending] = useState(null); // { files, kind }
  const inputRef = useRef(null);
  const typingRef = useRef({ active: false, timer: null });
  const recorder = useVoiceRecorder();
  const fileInputs = { media: useRef(null), document: useRef(null), audio: useRef(null), camera: useRef(null) };

  // Save drafts per conversation
  useEffect(() => {
    if (!editing) sessionStorage.setItem(`draft:${conversation.id}`, text);
  }, [text, conversation.id, editing]);

  useEffect(() => {
    if (editing) {
      setText(editing.text || '');
      inputRef.current?.focus();
    }
  }, [editing]);

  useEffect(() => {
    if (replyTo) inputRef.current?.focus();
  }, [replyTo]);

  // auto-grow textarea
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [text]);

  const stopTyping = () => {
    clearTimeout(typingRef.current.timer);
    if (typingRef.current.active) chat.sendTyping(conversation.id, false);
    typingRef.current.active = false;
  };
  useEffect(() => () => stopTyping(), []); // eslint-disable-line react-hooks/exhaustive-deps

  // Tell others that I'm recording audio
  useEffect(() => {
    if (recorder.state === 'recording') chat.sendTyping(conversation.id, true, 'recording');
    else chat.sendTyping(conversation.id, false, 'recording');
  }, [recorder.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const onChange = (e) => {
    setText(e.target.value);
    if (editing) return;
    if (!typingRef.current.active && e.target.value.trim()) {
      typingRef.current.active = true;
      chat.sendTyping(conversation.id, true);
    }
    clearTimeout(typingRef.current.timer);
    typingRef.current.timer = setTimeout(stopTyping, 2500);
  };

  const submit = async () => {
    const value = text.trim();
    if (!value) return;
    if (editing) {
      try {
        await chat.editMessage(editing, value);
        onCancelEdit();
        setText(sessionStorage.getItem(`draft:${conversation.id}`) || '');
      } catch (err) {
        ui.error(err.message);
      }
      return;
    }
    setText('');
    setEmojiOpen(false);
    stopTyping();
    onCancelReply();
    chat.sendText(conversation.id, value, replyTo);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && enterToSend && !isMobile) {
      e.preventDefault();
      submit();
    }
    if (e.key === 'Escape') {
      if (editing) onCancelEdit();
      else if (replyTo) onCancelReply();
    }
  };

  const onFiles = (kind) => (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (files.length) setPending({ files: files.slice(0, 10), kind });
  };

  // Paste images from the clipboard
  const onPaste = (e) => {
    const files = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/'));
    if (files.length) {
      e.preventDefault();
      setPending({ files, kind: 'media' });
    }
  };

  const sendAttachments = (entries) => {
    entries.forEach(({ file, caption, duration }, i) => {
      const kind = file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : file.type.startsWith('audio/') ? 'audio' : 'document';
      chat.sendMedia(conversation.id, file, { type: kind, caption, duration, replyTo: i === 0 ? replyTo : null });
    });
    setPending(null);
    onCancelReply();
  };

  const startRecording = async () => {
    try {
      await recorder.start();
    } catch (err) {
      ui.error(err.message);
    }
  };

  const sendVoice = () => {
    const blob = recorder.blob;
    if (!blob) return;
    const ext = blob.type.includes('ogg') ? 'ogg' : blob.type.includes('mp4') ? 'm4a' : 'webm';
    const file = new File([blob], `voice-${Date.now()}.${ext}`, { type: blob.type.split(';')[0] || 'audio/webm' });
    chat.sendMedia(conversation.id, file, { type: 'voice', duration: Math.round(recorder.seconds * 10) / 10, replyTo });
    recorder.reset();
    onCancelReply();
  };

  const banner = editing || replyTo;
  const bannerMsg = editing || replyTo;

  return (
    <div className="shrink-0 bg-panel-2">
      {banner && (
        <div className="flex items-center gap-2 px-3 pt-2 md:px-4">
          <div className="flex min-w-0 flex-1 overflow-hidden rounded-lg bg-quote" style={{ borderLeft: `4px solid ${editing ? '#00a884' : colorFor(bannerMsg.senderId)}` }}>
            <div className="min-w-0 flex-1 px-3 py-2">
              <div className="flex items-center gap-1 text-[13px] font-medium" style={{ color: editing ? '#00a884' : colorFor(bannerMsg.senderId) }}>
                {editing ? (
                  <>
                    <Pencil size={13} /> Editing message
                  </>
                ) : bannerMsg.senderId === user.id ? (
                  'You'
                ) : (
                  bannerMsg.senderName || conversation.participants.find((p) => p.id === bannerMsg.senderId)?.name
                )}
              </div>
              <div className="truncate text-[13px] text-ink-2">{messagePreview(bannerMsg, user.id)}</div>
            </div>
            {bannerMsg.media?.thumbnailUrl && <img src={bannerMsg.media.thumbnailUrl} alt="" className="h-14 w-14 object-cover" />}
          </div>
          <IconButton
            icon={X}
            label="Cancel"
            onClick={() => {
              if (editing) {
                onCancelEdit();
                setText(sessionStorage.getItem(`draft:${conversation.id}`) || '');
              } else onCancelReply();
            }}
          />
        </div>
      )}

      {emojiOpen && (
        <Suspense fallback={<div className="h-64" />}>
          <EmojiPicker
            onSelect={(e) => {
              const el = inputRef.current;
              const start = el?.selectionStart ?? text.length;
              const end = el?.selectionEnd ?? text.length;
              const next = text.slice(0, start) + e + text.slice(end);
              setText(next);
              requestAnimationFrame(() => {
                if (!el) return;
                el.selectionStart = el.selectionEnd = start + e.length;
                if (!isMobile) el.focus();
              });
            }}
          />
        </Suspense>
      )}

      <div className="safe-bottom flex items-end gap-1 px-2 pt-2 md:gap-2 md:px-4">
        {recorder.state === 'recording' ? (
          <>
            <IconButton icon={Trash2} label="Cancel recording" onClick={recorder.cancel} className="text-danger" />
            <div className="flex h-11 flex-1 items-center gap-3 rounded-full bg-input px-4">
              <span className="h-3 w-3 animate-pulse rounded-full bg-danger" />
              <span className="font-mono text-sm tabular-nums">{formatDuration(recorder.seconds)}</span>
              <div className="flex h-6 flex-1 items-center gap-[3px] overflow-hidden" aria-hidden="true">
                {Array.from({ length: 28 }).map((_, i) => (
                  <span key={i} className="w-[3px] rounded-full bg-brand transition-all" style={{ height: `${Math.max(12, Math.min(100, recorder.level * 260 * (0.5 + ((i * 37) % 10) / 10)))}%` }} />
                ))}
              </div>
              <span className="hidden text-xs text-ink-2 sm:inline">Recording…</span>
            </div>
            <button onClick={recorder.stop} aria-label="Stop recording" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-danger text-white">
              <Square size={18} fill="currentColor" />
            </button>
          </>
        ) : recorder.state === 'preview' ? (
          <>
            <IconButton icon={Trash2} label="Discard voice message" onClick={recorder.cancel} className="text-danger" />
            <VoicePreview blob={recorder.blob} seconds={recorder.seconds} />
            <button onClick={sendVoice} aria-label="Send voice message" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand text-white">
              <Send size={20} />
            </button>
          </>
        ) : (
          <>
            <IconButton icon={emojiOpen ? X : Smile} label="Emoji" onClick={() => setEmojiOpen((o) => !o)} className="mb-0.5" />
            {!editing && (
              <Menu
                align="left"
                trigger={<IconButton icon={Paperclip} label="Attach" className="mb-0.5" />}
                items={[
                  { label: 'Photos & videos', icon: ImageIcon, onClick: () => fileInputs.media.current.click() },
                  { label: 'Document', icon: FileText, onClick: () => fileInputs.document.current.click() },
                  { label: 'Audio', icon: Headphones, onClick: () => fileInputs.audio.current.click() },
                  isMobile && { label: 'Camera', icon: Camera, onClick: () => fileInputs.camera.current.click() },
                ]}
              />
            )}
            <textarea
              ref={inputRef}
              value={text}
              onChange={onChange}
              onKeyDown={onKeyDown}
              onPaste={onPaste}
              onBlur={stopTyping}
              rows={1}
              maxLength={5000}
              placeholder={editing ? 'Edit message' : 'Type a message'}
              className="mb-0.5 max-h-[140px] min-h-[44px] flex-1 resize-none rounded-3xl bg-input px-4 py-[11px] text-[15px] leading-[22px] outline-none placeholder:text-ink-2 md:rounded-lg"
            />
            {text.trim() || editing ? (
              <button onClick={submit} aria-label={editing ? 'Save edit' : 'Send'} className="mb-0.5 grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand text-white active:scale-95">
                <Send size={20} />
              </button>
            ) : (
              <button onClick={startRecording} aria-label="Record voice message" title="Record voice message" className="mb-0.5 grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand text-white active:scale-95">
                <Mic size={21} />
              </button>
            )}
          </>
        )}
      </div>

      <input ref={fileInputs.media} type="file" accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime" multiple hidden onChange={onFiles('media')} />
      <input ref={fileInputs.document} type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.txt,.csv" multiple hidden onChange={onFiles('document')} />
      <input ref={fileInputs.audio} type="file" accept="audio/*" multiple hidden onChange={onFiles('audio')} />
      <input ref={fileInputs.camera} type="file" accept="image/*" capture="environment" hidden onChange={onFiles('media')} />

      {pending && <AttachmentPreview files={pending.files} onCancel={() => setPending(null)} onSend={sendAttachments} />}
    </div>
  );
}
