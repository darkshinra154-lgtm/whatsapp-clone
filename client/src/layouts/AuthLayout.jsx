import { Lock } from 'lucide-react';
import { Logo } from '../components/common/Logo';

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="h-full overflow-y-auto bg-panel-2">
      <div className="h-40 bg-primary md:h-56 dark:bg-panel" />
      <div className="mx-auto -mt-28 w-full max-w-md px-4 pb-10 md:-mt-40">
        <div className="mb-5 flex items-center justify-center text-white">
          <Logo size={44} withText />
        </div>
        <div className="rounded-2xl bg-panel p-6 shadow-xl sm:p-8">
          <h1 className="text-2xl font-semibold">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-ink-2">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
        {footer && <div className="mt-5 text-center text-sm text-ink-2">{footer}</div>}
        <p className="mt-6 flex items-center justify-center gap-1.5 text-xs text-ink-2">
          <Lock size={12} /> Passwords are hashed with bcrypt · sessions use secure httpOnly cookies
        </p>
      </div>
    </div>
  );
}
