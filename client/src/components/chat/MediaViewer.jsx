import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Download } from 'lucide-react';
import { Avatar } from '../common/ui';
import { relativeTime } from '../../utils/format';

/** Full-screen image viewer (lightbox). */
export default function MediaViewer({ message, conversation, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const sender = conversation.participants.find((p) => p.id === message.senderId) || { id: message.senderId, name: message.senderName };
  return createPortal(
    <div className="animate-fade-in fixed inset-0 z-50 flex flex-col bg-black/95 text-white">
      <header className="flex items-center gap-3 p-3">
        <Avatar user={sender} size={40} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">{sender.name}</div>
          <div className="text-xs opacity-70">{relativeTime(message.createdAt)}</div>
        </div>
        <a href={message.media.url} download={message.media.fileName} className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10" aria-label="Download">
          <Download size={20} />
        </a>
        <button onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10" aria-label="Close">
          <X size={22} />
        </button>
      </header>
      <div className="flex min-h-0 flex-1 items-center justify-center p-4" onClick={onClose}>
        <img src={message.media.url} alt={message.text || ''} className="max-h-full max-w-full object-contain" onClick={(e) => e.stopPropagation()} />
      </div>
      {message.text && <p className="safe-bottom px-6 pb-4 text-center text-sm">{message.text}</p>}
    </div>,
    document.body
  );
}
