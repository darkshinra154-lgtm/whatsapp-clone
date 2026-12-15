import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { Modal, Button } from '../components/common/ui';

const UIContext = createContext(null);

export function UIProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [dialog, setDialog] = useState(null);
  const idRef = useRef(0);

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const toast = useCallback(
    (message, opts = {}) => {
      const id = ++idRef.current;
      const t = { id, message, type: opts.type || 'info', title: opts.title, onClick: opts.onClick, avatar: opts.avatar };
      setToasts((list) => [...list.slice(-3), t]);
      setTimeout(() => dismiss(id), opts.duration || 3500);
      return id;
    },
    [dismiss]
  );

  /** Promise-based confirm dialog: `if (await confirm({...})) ...` – may also return the chosen option value */
  const confirm = useCallback(
    (opts) =>
      new Promise((resolve) => {
        setDialog({ ...opts, resolve });
      }),
    []
  );

  const close = (value) => {
    dialog?.resolve(value);
    setDialog(null);
  };

  const value = useMemo(
    () => ({
      toast,
      success: (m, o) => toast(m, { ...o, type: 'success' }),
      error: (m, o) => toast(m, { ...o, type: 'error' }),
      confirm,
    }),
    [toast, confirm]
  );

  const icons = { success: CheckCircle2, error: AlertCircle, info: Info };

  return (
    <UIContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[70] flex flex-col items-center gap-2 px-4 md:bottom-6" aria-live="polite">
        {toasts.map((t) => {
          const Icon = icons[t.type];
          return (
            <div
              key={t.id}
              onClick={() => {
                t.onClick?.();
                dismiss(t.id);
              }}
              className={`animate-fade-in pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-lg bg-[#323739] px-4 py-3 text-sm text-white shadow-xl ${t.onClick ? 'cursor-pointer' : ''}`}
            >
              {t.avatar || <Icon size={18} className={t.type === 'error' ? 'text-red-300' : t.type === 'success' ? 'text-accent' : 'text-sky-300'} />}
              <div className="min-w-0 flex-1">
                {t.title && <div className="font-semibold">{t.title}</div>}
                <div className="line-clamp-2 break-words opacity-95">{t.message}</div>
              </div>
              <button onClick={(e) => { e.stopPropagation(); dismiss(t.id); }} aria-label="Dismiss" className="opacity-70 hover:opacity-100">
                <X size={16} />
              </button>
            </div>
          );
        })}
      </div>
      <Modal open={!!dialog} onClose={() => close(false)} size="sm" title={dialog?.title}>
        {dialog?.message && <p className="text-[15px] leading-relaxed text-ink-2">{dialog.message}</p>}
        {dialog?.options ? (
          <div className="mt-5 flex flex-col items-stretch gap-2">
            {dialog.options.map((o) => (
              <Button key={o.value} variant={o.danger ? 'danger' : 'secondary'} onClick={() => close(o.value)}>
                {o.label}
              </Button>
            ))}
            <Button variant="ghost" onClick={() => close(false)}>
              Cancel
            </Button>
          </div>
        ) : (
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => close(false)}>
              Cancel
            </Button>
            <Button variant={dialog?.danger ? 'danger' : 'primary'} onClick={() => close(true)}>
              {dialog?.confirmLabel || 'OK'}
            </Button>
          </div>
        )}
      </Modal>
    </UIContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useUI = () => useContext(UIContext);
