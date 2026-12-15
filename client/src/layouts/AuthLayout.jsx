import { Lock } from 'lucide-react';
import { Logo } from '../components/common/Logo';

/** WhatsApp Web-style auth page: teal band on top, floating white card with the green accent strip. */
export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="h-full overflow-y-auto bg-panel-2">
      <div className="h-52 bg-primary md:h-64 dark:bg-panel-2" />
      <div className="mx-auto -mt-32 w-full max-w-md px-4 pb-10 md:-mt-44">
        <div className="overflow-hidden rounded-xl bg-panel shadow-[0_6px_18px_rgba(11,20,26,.14)]">
          <div className="border-b-[6px] border-brand px-6 pb-8 pt-9 text-center sm:px-10">
            <div className="mb-4 flex justify-center">
              <Logo size={64} />
            </div>
            <h1 className="text-[26px] font-light tracking-tight">{title}</h1>
            {subtitle && <p className="mt-2 text-[14px] leading-relaxed text-ink-2">{subtitle}</p>}
          </div>
          <div className="px-6 py-7 sm:px-10">
            <div className="mx-auto max-w-sm text-left">{children}</div>
          </div>
        </div>
        {footer && <div className="mt-5 text-center text-sm text-ink-2">{footer}</div>}
        <p className="mt-6 flex items-center justify-center gap-1.5 text-xs text-ink-2">
          <Lock size={12} /> Your personal messages are encrypted end-to-end
        </p>
      </div>
    </div>
  );
}
