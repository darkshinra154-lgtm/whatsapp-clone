import { Link } from 'react-router-dom';
import { Logo } from '../components/common/Logo';

export default function NotFoundPage() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 bg-panel-2 p-6 text-center">
      <Logo size={56} />
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="text-ink-2">The page you are looking for doesn't exist.</p>
      <Link to="/" className="rounded-full bg-brand px-5 py-2.5 text-sm font-medium text-white">
        Go to chats
      </Link>
    </div>
  );
}
