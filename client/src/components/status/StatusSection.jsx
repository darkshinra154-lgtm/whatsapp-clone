import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Plus, Type, Camera, CircleDashed, Lock } from 'lucide-react';
import { statusApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useUI } from '../../context/UIContext';
import { useSocketEvent } from '../../context/SocketContext';
import { Avatar, EmptyState, IconButton, SectionHeader, Skeleton } from '../common/ui';
import { relativeTime } from '../../utils/format';

const StatusViewer = lazy(() => import('./StatusViewer'));
const StatusComposer = lazy(() => import('./StatusComposer'));

export default function StatusSection() {
  const { user } = useAuth();
  const ui = useUI();
  const [feed, setFeed] = useState(null);
  const [viewing, setViewing] = useState(null); // { groups, index }
  const [composer, setComposer] = useState(null); // 'text' | 'media'

  const load = useCallback(() => statusApi.feed().then(setFeed).catch((e) => ui.error(e.message)), [ui]);
  useEffect(() => {
    load();
  }, [load]);

  useSocketEvent('status:new', load);
  useSocketEvent('status:deleted', load);
  useSocketEvent(
    'status:viewed',
    useCallback(({ statusId }) => setFeed((f) => f && { ...f, mine: f.mine.map((s) => (s.id === statusId ? { ...s, viewerCount: (s.viewerCount || 0) + 1 } : s)) }), [])
  );

  const me = { user: { ...user, id: user.id }, statuses: feed?.mine || [], own: true };
  const recent = (feed?.updates || []).filter((g) => !g.allViewed);
  const viewed = (feed?.updates || []).filter((g) => g.allViewed);

  const open = (list, index) => setViewing({ groups: list, index });

  const Row = ({ group, onClick, list, i }) => {
    const last = group.statuses[group.statuses.length - 1];
    return (
      <button onClick={onClick || (() => open(list, i))} className="flex w-full items-center gap-4 px-4 py-2.5 text-left hover:bg-hover">
        <Avatar user={group.user} size={48} ring={group.allViewed ? 'seen' : 'unseen'} />
        <div className="min-w-0 flex-1 border-b border-line pb-2.5">
          <div className="truncate text-[16px]">{group.user.name}</div>
          <div className="text-[13px] text-ink-2">{relativeTime(last.createdAt)}</div>
        </div>
      </button>
    );
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <SectionHeader
        title="Status"
        actions={
          <>
            <IconButton icon={Type} label="Text status" onClick={() => setComposer('text')} />
            <IconButton icon={Camera} label="Photo or video status" onClick={() => setComposer('media')} />
          </>
        }
      />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <button
          onClick={() => (me.statuses.length ? open([me], 0) : setComposer('media'))}
          className="flex w-full items-center gap-4 px-4 py-3 text-left hover:bg-hover"
        >
          <div className="relative">
            <Avatar user={user} size={52} ring={me.statuses.length ? 'seen' : null} />
            {!me.statuses.length && (
              <span className="absolute -right-0.5 -bottom-0.5 grid h-5 w-5 place-items-center rounded-full border-2 border-panel bg-brand text-white">
                <Plus size={12} strokeWidth={3} />
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[16px]">My status</div>
            <div className="text-[13px] text-ink-2">
              {me.statuses.length ? `${me.statuses.length} update${me.statuses.length > 1 ? 's' : ''} · ${relativeTime(me.statuses[me.statuses.length - 1].createdAt)}` : 'Tap to add a status update'}
            </div>
          </div>
        </button>

        {feed === null ? (
          <Skeleton rows={4} />
        ) : (
          <>
            {recent.length > 0 && <div className="px-6 pt-4 pb-2 text-[13px] font-medium tracking-wide text-brand uppercase">Recent updates</div>}
            {recent.map((g, i) => (
              <Row key={g.user.id} group={g} list={recent} i={i} />
            ))}
            {viewed.length > 0 && <div className="px-6 pt-4 pb-2 text-[13px] font-medium tracking-wide text-ink-2 uppercase">Viewed updates</div>}
            {viewed.map((g, i) => (
              <Row key={g.user.id} group={g} list={viewed} i={i} />
            ))}
            {!recent.length && !viewed.length && <EmptyState icon={CircleDashed} title="No updates" text="Status updates from your contacts appear here and disappear after 24 hours." />}
            <p className="flex items-center justify-center gap-1.5 px-6 py-6 text-center text-xs text-ink-2">
              <Lock size={12} /> Your status is visible to {user.privacy?.status === 'everyone' ? 'everyone you chat with' : 'your contacts'} by default (Settings → Privacy).
            </p>
          </>
        )}
      </div>
      <Suspense fallback={null}>
        {viewing && (
          <StatusViewer
            groups={viewing.groups}
            startIndex={viewing.index}
            onClose={() => {
              setViewing(null);
              load();
            }}
            onDeleted={load}
          />
        )}
        {composer && (
          <StatusComposer
            mode={composer}
            onClose={() => setComposer(null)}
            onPosted={() => {
              setComposer(null);
              load();
            }}
          />
        )}
      </Suspense>
    </div>
  );
}
