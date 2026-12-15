import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { userApi } from '../../services/api';
import { useDebounce } from '../../hooks';
import { Avatar, SearchInput, Skeleton } from '../common/ui';

/** Multi-select list of registered users (used for new groups and adding members). */
export default function UserPicker({ selected, onChange, exclude = [] }) {
  const [q, setQ] = useState('');
  const debounced = useDebounce(q.trim(), 250);
  const [users, setUsers] = useState(null);
  const [known, setKnown] = useState({});

  useEffect(() => {
    const ctrl = new AbortController();
    userApi
      .search(debounced, ctrl.signal)
      .then((r) => {
        setUsers(r.users.filter((u) => !exclude.includes(u.id)));
        setKnown((k) => ({ ...k, ...Object.fromEntries(r.users.map((u) => [u.id, u])) }));
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [debounced]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (id) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-2 px-4 pb-3">
          {selected.map((id) => (
            <span key={id} className="flex items-center gap-1.5 rounded-full bg-panel-2 py-1 pr-1 pl-1">
              <Avatar user={known[id]} size={24} />
              <span className="text-sm">{known[id]?.name?.split(' ')[0]}</span>
              <button onClick={() => toggle(id)} aria-label="Remove" className="grid h-5 w-5 place-items-center rounded-full text-ink-2 hover:bg-hover">
                <X size={14} />
              </button>
            </span>
          ))}
        </div>
      )}
      <SearchInput value={q} onChange={setQ} placeholder="Search name or username" />
      <div className="min-h-0 flex-1 overflow-y-auto">
        {users === null ? (
          <Skeleton rows={5} />
        ) : users.length === 0 ? (
          <p className="p-6 text-center text-sm text-ink-2">No contacts found</p>
        ) : (
          users.map((u) => {
            const on = selected.includes(u.id);
            return (
              <button key={u.id} onClick={() => toggle(u.id)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-hover">
                <div className="relative">
                  <Avatar user={u} size={44} />
                  {on && (
                    <span className="absolute -right-0.5 -bottom-0.5 grid h-5 w-5 place-items-center rounded-full border-2 border-panel bg-brand text-white">
                      <Check size={12} />
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate">{u.name}</div>
                  <div className="truncate text-[13px] text-ink-2">{u.about ?? `@${u.username}`}</div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
