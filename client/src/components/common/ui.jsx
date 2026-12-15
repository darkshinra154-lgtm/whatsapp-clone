import { useEffect, useRef, useState, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, X, Users, ArrowLeft as BackIcon, Search as SearchGlyph } from 'lucide-react';
import { colorFor, initials } from '../../utils/format';

export function Avatar({ user, name, src, size = 40, group = false, online = false, ring = null, className = '', onClick }) {
  const label = name ?? user?.name ?? '?';
  const url = src ?? user?.avatar?.thumbnailUrl ?? user?.avatar?.url;
  const [failed, setFailed] = useState(false);
  const style = { width: size, height: size, fontSize: Math.round(size * 0.38) };
  const ringCls = ring === 'unseen' ? 'ring-2 ring-accent ring-offset-2 ring-offset-panel' : ring === 'seen' ? 'ring-2 ring-ink-2/40 ring-offset-2 ring-offset-panel' : '';
  let inner;
  if (url && !failed) inner = <img src={url} alt="" onError={() => setFailed(true)} className={`rounded-full object-cover ${ringCls}`} style={style} draggable={false} />;
  else if (group)
    inner = (
      <div className={`grid place-items-center rounded-full bg-[#dfe5e7] text-white dark:bg-[#6a7175] ${ringCls}`} style={style}>
        <Users style={{ width: size * 0.55, height: size * 0.55 }} className="text-[#a7b4ba] dark:text-[#cfd4d6]" />
      </div>
    );
  else
    inner = (
      <div className={`grid place-items-center rounded-full font-medium text-white select-none ${ringCls}`} style={{ ...style, background: colorFor(user?.id || label) }}>
        {initials(label)}
      </div>
    );
  return (
    <div className={`relative shrink-0 ${onClick ? 'cursor-pointer' : ''} ${className}`} onClick={onClick}>
      {inner}
      {online && <span className="absolute right-0 bottom-0 h-3 w-3 rounded-full border-2 border-panel bg-accent" aria-label="online" />}
    </div>
  );
}

export function IconButton({ icon: Icon, label, onClick, className = '', active = false, size = 20, badge, disabled, type = 'button', ...rest }) {
  return (
    <button
      type={type}
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`relative grid h-10 w-10 shrink-0 place-items-center rounded-full text-icon transition-colors hover:bg-black/5 disabled:opacity-40 dark:hover:bg-white/10 ${active ? 'bg-black/5 dark:bg-white/10' : ''} ${className}`}
      {...rest}
    >
      <Icon size={size} />
      {badge ? (
        <span className="absolute -top-0.5 -right-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand px-1 text-[10px] font-semibold text-white">
          {badge > 99 ? '99+' : badge}
        </span>
      ) : null}
    </button>
  );
}

export function Button({ children, variant = 'primary', className = '', loading = false, disabled, type = 'button', ...rest }) {
  const styles = {
    primary: 'bg-brand text-white hover:bg-brand-dark',
    secondary: 'border border-line text-brand hover:bg-hover',
    danger: 'bg-danger text-white hover:brightness-95',
    ghost: 'text-brand hover:bg-black/5 dark:hover:bg-white/10',
  };
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium transition disabled:opacity-60 ${styles[variant]} ${className}`}
      {...rest}
    >
      {loading && <Loader2 size={16} className="animate-spin" />}
      {children}
    </button>
  );
}

export const Spinner = ({ size = 22, className = '' }) => <Loader2 size={size} className={`animate-spin text-brand ${className}`} />;

export function Skeleton({ rows = 6 }) {
  return (
    <div className="animate-pulse" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3">
          <div className="h-12 w-12 rounded-full bg-panel-2" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-1/2 rounded bg-panel-2" />
            <div className="h-3 w-3/4 rounded bg-panel-2" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-8 py-14 text-center text-ink-2">
      {Icon && (
        <div className="grid h-16 w-16 place-items-center rounded-full bg-panel-2">
          <Icon size={28} className="text-icon" />
        </div>
      )}
      {title && <p className="font-medium text-ink">{title}</p>}
      {text && <p className="text-sm leading-relaxed">{text}</p>}
      {action}
    </div>
  );
}

export function Modal({ open, onClose, title, children, size = 'md', footer, padded = true }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  const widths = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-lg', xl: 'max-w-2xl' };
  return createPortal(
    <div className="animate-fade-in fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4 dark:bg-black/60" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div role="dialog" aria-modal="true" className={`animate-slide-up flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-panel shadow-2xl sm:animate-none sm:rounded-xl ${widths[size]}`}>
        {title && (
          <div className="flex items-center gap-3 border-b border-line px-5 py-3.5">
            <h2 className="flex-1 text-base font-medium">{title}</h2>
            <IconButton icon={X} label="Close" onClick={onClose} />
          </div>
        )}
        <div className={`flex-1 overflow-y-auto ${padded ? 'p-5' : ''}`}>{children}</div>
        {footer && <div className="safe-bottom flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}

/** Dropdown menu anchored to a trigger; closes on outside click / Escape. */
export function Menu({ trigger, items, align = 'right', className = '' }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const btnRef = useRef(null);
  const menuRef = useRef(null);

  useLayoutEffect(() => {
    if (!open || !btnRef.current || !menuRef.current) return;
    const r = btnRef.current.getBoundingClientRect();
    const m = menuRef.current.getBoundingClientRect();
    let top = r.bottom + 4;
    if (top + m.height > window.innerHeight - 8) top = Math.max(8, r.top - m.height - 4);
    let left = align === 'right' ? r.right - m.width : r.left;
    left = Math.min(Math.max(8, left), window.innerWidth - m.width - 8);
    setPos({ top, left });
  }, [open, align]);

  useEffect(() => {
    if (!open) return;
    const close = (e) => {
      if (menuRef.current?.contains(e.target) || btnRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('touchstart', close);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', () => setOpen(false), { once: true });
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('touchstart', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <>
      <span ref={btnRef} className={`inline-flex ${className}`} onClick={() => { setPos(null); setOpen((o) => !o); }}>
        {trigger}
      </span>
      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            className="animate-fade-in fixed z-[60] min-w-[200px] rounded-lg bg-panel py-2 shadow-[0_2px_5px_rgba(11,20,26,.26),0_2px_10px_rgba(11,20,26,.16)] dark:bg-[#233138]"
            style={pos ? { top: pos.top, left: pos.left } : { top: -9999, left: -9999 }}
          >
            {items.filter(Boolean).map((item) => (
              <button
                key={item.label}
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  setOpen(false);
                  item.onClick?.();
                }}
                className={`flex w-full items-center gap-3 px-5 py-2.5 text-left text-[14.5px] hover:bg-hover disabled:opacity-50 ${item.danger ? 'text-danger' : ''}`}
              >
                {item.icon && <item.icon size={18} className={item.danger ? '' : 'text-icon'} />}
                {item.label}
              </button>
            ))}
          </div>,
          document.body
        )}
    </>
  );
}

export function Toggle({ checked, onChange, label, description, disabled }) {
  return (
    <label className={`flex cursor-pointer items-center gap-4 px-5 py-3.5 hover:bg-hover ${disabled ? 'opacity-50' : ''}`}>
      <div className="flex-1">
        <div className="text-[15px]">{label}</div>
        {description && <div className="mt-0.5 text-[13px] text-ink-2">{description}</div>}
      </div>
      <span className="relative inline-flex">
        <input type="checkbox" className="peer sr-only" checked={!!checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
        <span className="h-5 w-9 rounded-full bg-ink-2/40 transition peer-checked:bg-brand" />
        <span className="absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition peer-checked:translate-x-4" />
      </span>
    </label>
  );
}

export function Field({ label, error, children, hint }) {
  return (
    <label className="block">
      {label && <span className="mb-1.5 block text-[13px] text-ink-2">{label}</span>}
      {children}
      {error ? <span className="mt-1 block text-xs text-danger">{error}</span> : hint ? <span className="mt-1 block text-xs text-ink-2">{hint}</span> : null}
    </label>
  );
}

export const inputCls =
  'w-full rounded-lg border border-line bg-panel px-3 py-2.5 text-[15px] outline-none transition placeholder:text-ink-2/70 focus:border-brand dark:bg-input';

export function SectionHeader({ title, onBack, actions }) {
  return (
    <header className="flex h-[60px] shrink-0 items-center gap-3 bg-panel px-3 md:h-[64px]">
      {onBack && <IconButton icon={BackIcon} label="Back" onClick={onBack} />}
      <h1 className={`flex-1 text-[19px] font-semibold md:text-[22px] ${onBack ? '' : 'pl-2'}`}>{title}</h1>
      <div className="flex items-center gap-1">{actions}</div>
    </header>
  );
}

export function SearchInput({ value, onChange, placeholder = 'Search', autoFocus, onKeyDown }) {
  return (
    <div className="px-3 pb-2">
      <div className="flex h-9 items-center gap-3 rounded-lg bg-panel-2 px-3 text-icon focus-within:ring-1 focus-within:ring-brand/40">
        <SearchGlyph size={17} />
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          autoFocus={autoFocus}
          className="min-w-0 flex-1 bg-transparent text-[14.5px] text-ink outline-none placeholder:text-ink-2"
        />
        {value && (
          <button onClick={() => onChange('')} aria-label="Clear search" className="text-icon">
            <X size={16} />
          </button>
        )}
      </div>
    </div>
  );
}

export function ProgressBar({ value }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
      <div className="h-full bg-brand transition-[width]" style={{ width: `${Math.round((value || 0) * 100)}%` }} />
    </div>
  );
}
