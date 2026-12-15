import { useEffect, useState } from 'react';
import { Star, StarOff } from 'lucide-react';
import { messageApi } from '../../services/api';
import { useChatActions } from '../../context/ChatContext';
import { useAuth } from '../../context/AuthContext';
import { useUI } from '../../context/UIContext';
import { EmptyState, IconButton, SectionHeader, Skeleton } from '../common/ui';
import { listTime, messagePreview } from '../../utils/format';

export default function StarredSection({ onBack }) {
  const [items, setItems] = useState(null);
  const chat = useChatActions();
  const { user } = useAuth();
  const ui = useUI();

  useEffect(() => {
    messageApi.starred().then((r) => setItems(r.messages)).catch((e) => ui.error(e.message));
  }, [ui]);

  const unstar = async (m) => {
    try {
      await messageApi.star(m.id);
      setItems((l) => l.filter((x) => x.id !== m.id));
    } catch (e) {
      ui.error(e.message);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <SectionHeader title="Starred messages" onBack={onBack} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        {items === null ? (
          <Skeleton rows={5} />
        ) : items.length === 0 ? (
          <EmptyState icon={Star} title="No starred messages" text="Tap and hold (or right-click) any message and choose Star to find it here easily." />
        ) : (
          items.map((m) => (
            <div key={m.id} className="flex items-start gap-2 border-b border-line px-4 py-3 hover:bg-hover">
              <button onClick={() => chat.jumpTo(m.conversationId, m.id)} className="min-w-0 flex-1 text-left">
                <div className="flex justify-between gap-2 text-xs text-ink-2">
                  <span className="truncate">
                    {m.senderId === user.id ? 'You' : m.senderName} ▸ {m.conversationName}
                  </span>
                  <span className="shrink-0">{listTime(m.createdAt)}</span>
                </div>
                <div className="mt-1 inline-block max-w-full rounded-lg bg-bubble-in px-3 py-1.5 text-sm shadow-sm">
                  <span className="line-clamp-3 break-words">{messagePreview(m, user.id)}</span>
                </div>
              </button>
              <IconButton icon={StarOff} label="Unstar" onClick={() => unstar(m)} />
            </div>
          ))
        )}
      </div>
    </div>
  );
}
