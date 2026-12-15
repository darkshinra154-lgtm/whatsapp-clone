import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Send, Palette, ImagePlus, Users, Globe } from 'lucide-react';
import { statusApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useUI } from '../../context/UIContext';
import { ProgressBar, Spinner } from '../common/ui';
import { STATUS_COLORS } from '../../config';

export default function StatusComposer({ mode, onClose, onPosted }) {
  const { user } = useAuth();
  const ui = useUI();
  const [text, setText] = useState('');
  const [color, setColor] = useState(STATUS_COLORS[0]);
  const [file, setFile] = useState(null);
  const [url, setUrl] = useState(null);
  const [caption, setCaption] = useState('');
  const [privacy, setPrivacy] = useState(user.privacy?.status || 'contacts');
  const [progress, setProgress] = useState(null);

  useEffect(() => {
    if (!file) return setUrl(null);
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const isText = mode === 'text';
  const type = isText ? 'text' : file?.type.startsWith('video/') ? 'video' : 'image';

  const post = async () => {
    if (isText && !text.trim()) return;
    if (!isText && !file) return;
    setProgress(0);
    try {
      let duration;
      if (type === 'video') {
        duration = await new Promise((res) => {
          const v = document.createElement('video');
          v.preload = 'metadata';
          v.onloadedmetadata = () => res(v.duration);
          v.onerror = () => res(undefined);
          v.src = url;
        });
        if (duration > 60) {
          setProgress(null);
          return ui.error('Status videos can be up to 60 seconds long');
        }
      }
      await statusApi.create({ type, text: isText ? text.trim() : undefined, backgroundColor: color, caption: caption.trim() || undefined, privacy, duration }, file, setProgress);
      ui.success('Status posted');
      onPosted();
    } catch (err) {
      setProgress(null);
      ui.error(err.message);
    }
  };

  return createPortal(
    <div className="animate-fade-in fixed inset-0 z-50 flex flex-col text-white" style={{ background: isText ? color : '#111b21' }}>
      <header className="flex items-center gap-2 p-3">
        <button onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10" aria-label="Close">
          <X size={24} />
        </button>
        <div className="flex-1" />
        {isText && (
          <button onClick={() => setColor(STATUS_COLORS[(STATUS_COLORS.indexOf(color) + 1) % STATUS_COLORS.length])} className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10" aria-label="Change colour">
            <Palette size={22} />
          </button>
        )}
        <button onClick={() => setPrivacy((p) => (p === 'contacts' ? 'everyone' : 'contacts'))} className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-sm" title="Who can see this status">
          {privacy === 'contacts' ? <Users size={16} /> : <Globe size={16} />}
          {privacy === 'contacts' ? 'My contacts' : 'Everyone I chat with'}
        </button>
      </header>

      <div className="flex min-h-0 flex-1 items-center justify-center p-6">
        {isText ? (
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={700}
            autoFocus
            placeholder="Type a status"
            className="h-full max-h-[60vh] w-full max-w-xl resize-none bg-transparent text-center text-[clamp(24px,5vw,36px)] font-medium text-white outline-none placeholder:text-white/60"
          />
        ) : url ? (
          type === 'video' ? <video src={url} controls className="max-h-full max-w-full rounded-lg" /> : <img src={url} alt="" className="max-h-full max-w-full rounded-lg object-contain" />
        ) : (
          <label className="flex cursor-pointer flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-white/30 px-10 py-14 text-center hover:bg-white/5">
            <ImagePlus size={48} />
            <span>Choose a photo or video (max 60s)</span>
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime" hidden onChange={(e) => setFile(e.target.files?.[0] || null)} />
          </label>
        )}
      </div>

      <div className="safe-bottom mx-auto flex w-full max-w-xl items-center gap-2 px-4 pt-2">
        {!isText && file && <input value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={300} placeholder="Add a caption…" className="flex-1 rounded-full bg-white/15 px-4 py-3 outline-none placeholder:text-white/60" />}
        {isText && <div className="flex-1 text-sm opacity-70">{text.length}/700</div>}
        {progress !== null ? (
          <div className="flex w-40 items-center gap-2">
            <ProgressBar value={progress} />
            <Spinner size={18} className="text-white" />
          </div>
        ) : (
          <button onClick={post} disabled={isText ? !text.trim() : !file} className="grid h-14 w-14 place-items-center rounded-full bg-brand shadow-lg disabled:opacity-50" aria-label="Post status">
            <Send size={22} />
          </button>
        )}
      </div>
    </div>,
    document.body
  );
}
