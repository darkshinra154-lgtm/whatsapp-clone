import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Eye, Trash2, ChevronLeft, ChevronRight, Send, Pause, Play } from 'lucide-react';
import { statusApi } from '../../services/api';
import { useChatActions } from '../../context/ChatContext';
import { useUI } from '../../context/UIContext';
import { Avatar, Modal } from '../common/ui';
import { relativeTime } from '../../utils/format';

const IMAGE_MS = 5000;

/** Full-screen status viewer with progress bars, tap navigation, pause, viewers and reply. */
export default function StatusViewer({ groups, startIndex = 0, onClose, onDeleted }) {
  const [gi, setGi] = useState(startIndex);
  const [si, setSi] = useState(() => {
    const g = groups[startIndex];
    const firstUnseen = g.statuses.findIndex((s) => !s.viewed);
    return g.own || firstUnseen < 0 ? 0 : firstUnseen;
  });
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [viewers, setViewers] = useState(null);
  const [reply, setReply] = useState('');
  const [deleted, setDeleted] = useState([]);
  const videoRef = useRef(null);
  const chat = useChatActions();
  const ui = useUI();

  const group = groups[gi];
  const statuses = group.statuses.filter((s) => !deleted.includes(s.id));
  const status = statuses[si];

  const next = useCallback(() => {
    setProgress(0);
    if (si < statuses.length - 1) setSi(si + 1);
    else if (gi < groups.length - 1) {
      setGi(gi + 1);
      setSi(0);
    } else onClose();
  }, [si, gi, statuses.length, groups.length, onClose]);

  const prev = () => {
    setProgress(0);
    if (si > 0) setSi(si - 1);
    else if (gi > 0) {
      setGi(gi - 1);
      setSi(0);
    }
  };

  useEffect(() => {
    if (!status) onClose();
  }, [status, onClose]);

  // mark as viewed
  useEffect(() => {
    if (status && !group.own && !status.viewed) {
      statusApi.view(status.id).catch(() => {});
      status.viewed = true;
    }
  }, [status, group.own]);

  // auto-advance timer for text/images
  useEffect(() => {
    if (!status || status.type === 'video' || paused || viewers || reply) return undefined;
    const started = Date.now() - progress * IMAGE_MS;
    const id = setInterval(() => {
      const p = (Date.now() - started) / IMAGE_MS;
      if (p >= 1) next();
      else setProgress(p);
    }, 50);
    return () => clearInterval(id);
  }, [status, paused, viewers, reply, next]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (paused || viewers || reply) v.pause();
    else v.play().catch(() => {});
  }, [paused, viewers, reply, status]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT') return;
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') next();
      if (e.key === 'ArrowLeft') prev();
      if (e.key === ' ') setPaused((p) => !p);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!status) return null;

  const remove = async () => {
    if (!(await ui.confirm({ title: 'Delete this status update?', confirmLabel: 'Delete', danger: true }))) return;
    try {
      await statusApi.remove(status.id);
      setDeleted((d) => [...d, status.id]);
      onDeleted?.();
      if (statuses.length === 1) onClose();
      else if (si >= statuses.length - 1) setSi(si - 1);
    } catch (e) {
      ui.error(e.message);
    }
  };

  const sendReply = async () => {
    const text = reply.trim();
    if (!text) return;
    try {
      const conv = await chat.startPrivateChat(group.user.id);
      const quote = status.type === 'text' ? status.text : status.caption || (status.type === 'image' ? '📷 Photo' : '🎥 Video');
      await chat.sendText(conv.id, `↩️ Status: "${quote.slice(0, 80)}"\n${text}`);
      setReply('');
      onClose();
    } catch (e) {
      ui.error(e.message);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black text-white">
      <div className="relative flex h-full w-full max-w-[480px] flex-col">
        {/* progress bars */}
        <div className="absolute inset-x-0 top-0 z-20 flex gap-1 px-2 pt-2">
          {statuses.map((s, i) => (
            <div key={s.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/35">
              <div className="h-full bg-white" style={{ width: i < si ? '100%' : i === si ? `${progress * 100}%` : '0%' }} />
            </div>
          ))}
        </div>
        <header className="absolute inset-x-0 top-3 z-20 flex items-center gap-3 px-3 pt-2">
          <Avatar user={group.user} size={40} />
          <div className="min-w-0 flex-1">
            <div className="truncate font-medium">{group.own ? 'My status' : group.user.name}</div>
            <div className="text-xs opacity-80">{relativeTime(status.createdAt)}</div>
          </div>
          <button onClick={() => setPaused((p) => !p)} className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10" aria-label={paused ? 'Play' : 'Pause'}>
            {paused ? <Play size={20} /> : <Pause size={20} />}
          </button>
          {group.own && (
            <button onClick={remove} className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10" aria-label="Delete status">
              <Trash2 size={20} />
            </button>
          )}
          <button onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10" aria-label="Close">
            <X size={24} />
          </button>
        </header>

        {/* content */}
        <div className="relative flex min-h-0 flex-1 items-center justify-center" onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} onPointerLeave={() => setPaused(false)}>
          {status.type === 'text' && (
            <div className="flex h-full w-full items-center justify-center p-8 text-center text-[clamp(22px,5vw,34px)] leading-snug font-medium break-words whitespace-pre-wrap" style={{ background: status.backgroundColor }}>
              {status.text}
            </div>
          )}
          {status.type === 'image' && <img src={status.media.url} alt="" className="max-h-full max-w-full object-contain" draggable={false} />}
          {status.type === 'video' && (
            <video
              ref={videoRef}
              key={status.id}
              src={status.media.url}
              autoPlay
              playsInline
              className="max-h-full max-w-full"
              onTimeUpdate={(e) => e.target.duration && setProgress(e.target.currentTime / e.target.duration)}
              onEnded={next}
            />
          )}
          {status.caption && <p className="absolute inset-x-0 bottom-4 bg-black/40 px-6 py-3 text-center text-[15px]">{status.caption}</p>}
          {/* tap zones */}
          <button onClick={prev} className="absolute inset-y-0 left-0 w-1/3" aria-label="Previous" />
          <button onClick={next} className="absolute inset-y-0 right-0 w-1/3" aria-label="Next" />
          <button onClick={prev} className="absolute top-1/2 left-2 hidden -translate-y-1/2 rounded-full bg-white/15 p-1.5 md:block" aria-label="Previous status">
            <ChevronLeft size={22} />
          </button>
          <button onClick={next} className="absolute top-1/2 right-2 hidden -translate-y-1/2 rounded-full bg-white/15 p-1.5 md:block" aria-label="Next status">
            <ChevronRight size={22} />
          </button>
        </div>

        {/* footer */}
        <div className="safe-bottom z-20 px-3 pt-2">
          {group.own ? (
            <button
              onClick={() => statusApi.viewers(status.id).then((r) => setViewers(r.viewers)).catch((e) => ui.error(e.message))}
              className="mx-auto flex items-center gap-2 rounded-full px-4 py-2 hover:bg-white/10"
            >
              <Eye size={18} /> {status.viewerCount || 0} view{status.viewerCount === 1 ? '' : 's'}
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <input
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && sendReply()}
                placeholder="Reply…"
                maxLength={1000}
                className="flex-1 rounded-full bg-white/15 px-4 py-2.5 text-white outline-none placeholder:text-white/60"
              />
              <button onClick={sendReply} disabled={!reply.trim()} className="grid h-11 w-11 place-items-center rounded-full bg-brand disabled:opacity-50" aria-label="Send reply">
                <Send size={18} />
              </button>
            </div>
          )}
        </div>
      </div>

      <Modal open={!!viewers} onClose={() => setViewers(null)} title={`Viewed by ${viewers?.length || 0}`}>
        {viewers?.length ? (
          viewers.map((v) => (
            <div key={v.user.id} className="flex items-center gap-3 py-2 text-ink">
              <Avatar user={v.user} size={40} />
              <div className="flex-1">{v.user.name}</div>
              <div className="text-xs text-ink-2">{relativeTime(v.at)}</div>
            </div>
          ))
        ) : (
          <p className="text-sm text-ink-2">No views yet</p>
        )}
      </Modal>
    </div>,
    document.body
  );
}
