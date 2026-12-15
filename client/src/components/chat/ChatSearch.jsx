import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useDebounce } from '../../hooks';
import { searchApi } from '../../services/api';
import { useChatActions } from '../../context/ChatContext';
import { useAuth } from '../../context/AuthContext';
import { IconButton, SearchInput, Spinner } from '../common/ui';
import { listTime } from '../../utils/format';

/** Search inside the current conversation (server-side, access-controlled). */
export default function ChatSearch({ conversation, onClose }) {
  const [q, setQ] = useState('');
  const debounced = useDebounce(q.trim(), 300);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const chat = useChatActions();
  const { user } = useAuth();

  useEffect(() => {
    if (!debounced) return setResults(null);
    const ctrl = new AbortController();
    setLoading(true);
    searchApi
      .global(debounced, conversation.id, ctrl.signal)
      .then((r) => setResults(r.messages))
      .catch(() => {})
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [debounced, conversation.id]);

  return (
    <div className="relative z-20 border-b border-line bg-panel">
      <div className="flex items-center pt-2 pr-2">
        <div className="flex-1">
          <SearchInput value={q} onChange={setQ} placeholder={`Search messages in ${conversation.name}`} autoFocus />
        </div>
        <IconButton icon={X} label="Close search" onClick={onClose} className="-mt-2" />
      </div>
      {(results || loading) && (
        <div className="absolute inset-x-0 top-full max-h-[50vh] overflow-y-auto border-b border-line bg-panel shadow-lg">
          {loading && !results && (
            <div className="grid place-items-center p-6">
              <Spinner />
            </div>
          )}
          {results?.length === 0 && <p className="p-6 text-center text-sm text-ink-2">No messages found</p>}
          {results?.map((m) => (
            <button key={m.id} onClick={() => chat.jumpTo(conversation.id, m.id)} className="block w-full border-b border-line px-5 py-3 text-left hover:bg-hover">
              <div className="flex justify-between text-xs text-ink-2">
                <span>{m.senderId === user.id ? 'You' : m.senderName}</span>
                <span>{listTime(m.createdAt)}</span>
              </div>
              <div className="mt-0.5 line-clamp-2 text-sm">{m.text}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
