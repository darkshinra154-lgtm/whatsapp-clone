import { useEffect, useLayoutEffect, useRef, useState, lazy, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { Reply, Copy, Forward, Star, StarOff, Pencil, Info, Trash2, Plus, Download } from 'lucide-react';
import { QUICK_REACTIONS, EDIT_WINDOW_MS } from '../../config';
import { useIsMobile } from '../../hooks';

const EmojiPicker = lazy(() => import('../chat/EmojiPicker'));
const MENU_W = 210;
const BAR_W = 330;

/** Message context menu: floating popover on desktop, bottom sheet on phones. */
export default function MessageActions({ message: m, mine, myReaction, anchorRef, onClose, onAction }) {
  const isMobile = useIsMobile();
  const ref = useRef(null);
  const [picker, setPicker] = useState(false);
  const [pos, setPos] = useState(null);

  const canEdit = mine && ['text', 'image', 'video', 'document'].includes(m.type) && Date.now() - new Date(m.createdAt) < EDIT_WINDOW_MS && !m.forwarded;
  const items = [
    { id: 'reply', label: 'Reply', icon: Reply },
    m.text && { id: 'copy', label: 'Copy', icon: Copy },
    m.media && { id: 'download', label: 'Download', icon: Download },
    { id: 'forward', label: 'Forward', icon: Forward },
    { id: 'star', label: m.starred ? 'Unstar' : 'Star', icon: m.starred ? StarOff : Star },
    canEdit && { id: 'edit', label: 'Edit', icon: Pencil },
    mine && { id: 'info', label: 'Message info', icon: Info },
    { id: 'delete', label: 'Delete', icon: Trash2, danger: true },
  ].filter(Boolean);

  useLayoutEffect(() => {
    if (isMobile || !anchorRef?.current) return;
    const r = anchorRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const menuH = items.length * 41 + 16;
    const clampX = (x, w) => Math.min(Math.max(8, x), vw - w - 8);
    let barTop = r.top - 56;
    if (barTop < 70) barTop = r.bottom + 8;
    let menuTop = barTop > r.top ? barTop + 60 : r.top + 30;
    if (menuTop + menuH > vh - 8) menuTop = Math.max(8, vh - menuH - 8);
    setPos({
      barTop,
      barLeft: clampX(mine ? r.right - BAR_W : r.left, BAR_W),
      menuTop,
      menuLeft: clampX(mine ? r.right - MENU_W : r.left, MENU_W),
    });
  }, [isMobile]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const close = (e) => !ref.current?.contains(e.target) && onClose();
    const onKey = (e) => e.key === 'Escape' && onClose();
    const t = setTimeout(() => {
      document.addEventListener('mousedown', close);
      document.addEventListener('wheel', onClose, { passive: true });
    }, 0);
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener('mousedown', close);
      document.removeEventListener('wheel', onClose);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const run = (action, extra) => {
    onClose();
    onAction(action, m, extra);
  };
  const click = (id) => {
    if (id === 'download') {
      const a = document.createElement('a');
      a.href = m.media.url;
      a.download = m.media.fileName || 'file';
      a.click();
      return onClose();
    }
    run(id);
  };

  const reactions = (
    <div className="flex items-center gap-1 rounded-full bg-panel px-2 py-1.5 shadow-lg dark:bg-[#233138]">
      {QUICK_REACTIONS.map((e) => (
        <button key={e} onClick={() => run('react', e)} aria-label={`React ${e}`} className={`grid h-9 w-9 place-items-center rounded-full text-2xl transition hover:scale-125 ${myReaction === e ? 'bg-brand/20' : ''}`}>
          {e}
        </button>
      ))}
      <button onClick={() => setPicker((p) => !p)} aria-label="More reactions" className="grid h-9 w-9 place-items-center rounded-full bg-panel-2 text-icon">
        <Plus size={20} />
      </button>
    </div>
  );

  const menuButtons = items.map((it) => (
    <button key={it.id} onClick={() => click(it.id)} className={`flex w-full items-center gap-4 px-5 py-2.5 text-left text-[15px] hover:bg-hover active:bg-hover ${it.danger ? 'text-danger' : ''}`}>
      <it.icon size={18} className={it.danger ? '' : 'text-icon'} /> {it.label}
    </button>
  ));

  if (isMobile) {
    return createPortal(
      <div className="animate-fade-in fixed inset-0 z-50 flex flex-col justify-end bg-black/40">
        <div ref={ref} className="animate-slide-up safe-bottom max-h-[85dvh] overflow-y-auto rounded-t-2xl bg-panel pt-3">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-ink-2/30" />
          <div className="flex flex-col items-center gap-2 px-3">
            {reactions}
            {picker && (
              <Suspense fallback={null}>
                <EmojiPicker onSelect={(e) => run('react', e)} compact />
              </Suspense>
            )}
          </div>
          <div className="mt-2 pb-2">{menuButtons}</div>
        </div>
      </div>,
      document.body
    );
  }

  return createPortal(
    <div ref={ref} className="animate-fade-in" style={{ visibility: pos ? 'visible' : 'hidden' }}>
      <div className="fixed z-50" style={{ top: pos?.barTop, left: pos?.barLeft }}>
        {reactions}
        {picker && (
          <Suspense fallback={null}>
            <div className="mt-2 w-[330px] overflow-hidden rounded-xl shadow-xl">
              <EmojiPicker onSelect={(e) => run('react', e)} compact />
            </div>
          </Suspense>
        )}
      </div>
      {!picker && (
        <div className="fixed z-50 rounded-lg bg-panel py-2 shadow-xl dark:bg-[#233138]" style={{ top: pos?.menuTop, left: pos?.menuLeft, width: MENU_W }}>
          {menuButtons}
        </div>
      )}
    </div>,
    document.body
  );
}
