import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Send, FileText, Headphones, Plus } from 'lucide-react';
import { formatBytes } from '../../utils/format';

const LIMITS = { image: 10, video: 50, audio: 16, document: 50 }; // MB – same as the server
const kindOf = (f) => (f.type.startsWith('image/') ? 'image' : f.type.startsWith('video/') ? 'video' : f.type.startsWith('audio/') ? 'audio' : 'document');

function readDuration(file) {
  return new Promise((resolve) => {
    const el = document.createElement(file.type.startsWith('video/') ? 'video' : 'audio');
    el.preload = 'metadata';
    const url = URL.createObjectURL(file);
    el.onloadedmetadata = () => {
      resolve(Number.isFinite(el.duration) ? el.duration : undefined);
      URL.revokeObjectURL(url);
    };
    el.onerror = () => resolve(undefined);
    el.src = url;
  });
}

/** Full-screen preview before sending files (with captions). */
export default function AttachmentPreview({ files: initial, onCancel, onSend }) {
  const [files, setFiles] = useState(initial);
  const [index, setIndex] = useState(0);
  const [captions, setCaptions] = useState({});
  const urls = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);

  const file = files[index];
  const kind = file ? kindOf(file) : null;
  const tooBig = files.filter((f) => f.size > LIMITS[kindOf(f)] * 1024 * 1024);

  const send = async () => {
    const entries = await Promise.all(
      files.map(async (f, i) => ({ file: f, caption: (captions[i] || '').trim(), duration: ['audio', 'video'].includes(kindOf(f)) ? await readDuration(f) : undefined }))
    );
    onSend(entries);
  };

  const remove = (i) => {
    const next = files.filter((_, j) => j !== i);
    if (!next.length) return onCancel();
    setFiles(next);
    setIndex(Math.min(index, next.length - 1));
  };

  return createPortal(
    <div className="animate-fade-in fixed inset-0 z-50 flex flex-col bg-panel-2">
      <header className="flex items-center gap-3 px-3 py-3">
        <button onClick={onCancel} aria-label="Cancel" className="grid h-10 w-10 place-items-center rounded-full text-icon hover:bg-hover">
          <X size={22} />
        </button>
        <div className="min-w-0 flex-1 truncate text-sm text-ink-2">
          {file?.name} · {formatBytes(file?.size)}
        </div>
      </header>
      <div className="flex min-h-0 flex-1 items-center justify-center p-4">
        {kind === 'image' && <img src={urls[index]} alt="" className="max-h-full max-w-full rounded-lg object-contain shadow" />}
        {kind === 'video' && <video src={urls[index]} controls className="max-h-full max-w-full rounded-lg bg-black" />}
        {(kind === 'document' || kind === 'audio') && (
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-panel p-10 text-center shadow">
            {kind === 'audio' ? <Headphones size={64} className="text-[#ff9f43]" /> : <FileText size={64} className="text-sky-600" />}
            <div className="max-w-xs truncate font-medium">{file.name}</div>
            <div className="text-sm text-ink-2">{formatBytes(file.size)}</div>
            {kind === 'audio' && <audio src={urls[index]} controls />}
          </div>
        )}
      </div>
      {tooBig.length > 0 && <p className="px-4 pb-2 text-center text-sm text-danger">{tooBig.map((f) => f.name).join(', ')} is too large (max {LIMITS[kindOf(tooBig[0])]} MB)</p>}
      <div className="safe-bottom mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 pt-2">
        {(kind === 'image' || kind === 'video' || kind === 'document') && (
          <input
            value={captions[index] || ''}
            onChange={(e) => setCaptions((c) => ({ ...c, [index]: e.target.value }))}
            onKeyDown={(e) => e.key === 'Enter' && !tooBig.length && send()}
            placeholder="Add a caption…"
            maxLength={1000}
            autoFocus
            className="w-full rounded-lg bg-input px-4 py-3 outline-none"
          />
        )}
        <div className="flex items-center gap-2">
          <div className="flex flex-1 gap-2 overflow-x-auto py-1">
            {files.map((f, i) => (
              <div key={i} className="relative shrink-0">
                <button onClick={() => setIndex(i)} className={`grid h-14 w-14 place-items-center overflow-hidden rounded-lg border-2 bg-panel ${i === index ? 'border-brand' : 'border-transparent'}`}>
                  {kindOf(f) === 'image' ? <img src={urls[i]} alt="" className="h-full w-full object-cover" /> : <FileText size={22} className="text-icon" />}
                </button>
                {files.length > 1 && (
                  <button onClick={() => remove(i)} aria-label="Remove file" className="absolute -top-1.5 -right-1.5 grid h-5 w-5 place-items-center rounded-full bg-ink-2 text-white">
                    <X size={12} />
                  </button>
                )}
              </div>
            ))}
            <label className="grid h-14 w-14 shrink-0 cursor-pointer place-items-center rounded-lg border-2 border-dashed border-line text-icon" title="Add more">
              <Plus size={22} />
              <input type="file" multiple hidden onChange={(e) => setFiles((fs) => [...fs, ...e.target.files].slice(0, 10))} />
            </label>
          </div>
          <button onClick={send} disabled={tooBig.length > 0} aria-label="Send" className="relative grid h-14 w-14 shrink-0 place-items-center rounded-full bg-brand text-white shadow-lg disabled:opacity-50">
            <Send size={24} />
            {files.length > 1 && <span className="absolute -top-1 -right-1 grid h-6 w-6 place-items-center rounded-full bg-panel text-xs font-bold text-brand shadow">{files.length}</span>}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
