import { useCallback, useEffect, useState } from 'react';
import { Archive, ArrowLeft, Bell, MessageSquarePlus, MoreVertical, Users, Star, Settings, LogOut, MessageCircle, Search } from 'lucide-react';
import { useChatActions, useChatState, useSortedConversations } from '../../context/ChatContext';
import { useAuth } from '../../context/AuthContext';
import { useUI } from '../../context/UIContext';
import { useNotifications } from '../../context/NotificationContext';
import { useDebounce, useIsMobile } from '../../hooks';
import { searchApi } from '../../services/api';
import { EmptyState, IconButton, Menu, SearchInput, Skeleton } from '../common/ui';
import ChatListItem from './ChatListItem';
import SearchResults from './SearchResults';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'groups', label: 'Groups' },
];

export default function ChatsSection({ archived = false, onNavigate }) {
  const { activeId, loaded, typing, conversations } = useChatState();
  const chat = useChatActions();
  const { user, logout } = useAuth();
  const ui = useUI();
  const { unreadCount } = useNotifications();
  const isMobile = useIsMobile();
  const list = useSortedConversations({ archived });
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const debounced = useDebounce(q.trim(), 300);
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);

  const archivedCount = Object.values(conversations).filter((c) => c.archived).length;
  const archivedUnread = Object.values(conversations).filter((c) => c.archived && c.unreadCount > 0).length;

  useEffect(() => {
    if (!debounced) {
      setResults(null);
      return undefined;
    }
    const ctrl = new AbortController();
    setSearching(true);
    searchApi
      .global(debounced, undefined, ctrl.signal)
      .then(setResults)
      .catch((e) => e.name !== 'CanceledError' && setResults({ error: e.message }))
      .finally(() => setSearching(false));
    return () => ctrl.abort();
  }, [debounced]);

  const onAction = useCallback(
    async (id, action) => {
      try {
        if (action === 'read') return chat.markRead(id);
        if (action === 'delete') {
          const ok = await ui.confirm({ title: 'Delete this chat?', message: 'Messages will be removed from your device only. The other person keeps their copy.', confirmLabel: 'Delete chat', danger: true });
          if (!ok) return;
        }
        if (action === 'mute') {
          const hours = await ui.confirm({
            title: 'Mute notifications',
            message: 'Other members will not see that you muted this chat.',
            options: [
              { label: '8 hours', value: 8 },
              { label: '1 week', value: 168 },
              { label: 'Always', value: -1 },
            ],
          });
          if (!hours) return;
          return chat.chatAction(id, 'mute', { muteHours: hours > 0 ? hours : 0 });
        }
        await chat.chatAction(id, action);
        const labels = { archive: 'Chat archived', unarchive: 'Chat unarchived', pin: 'Chat pinned', unpin: 'Chat unpinned', unmute: 'Chat unmuted', delete: 'Chat deleted' };
        if (labels[action]) ui.toast(labels[action]);
      } catch (err) {
        ui.error(err.message);
      }
    },
    [chat, ui]
  );

  const filtered = list.filter((c) => (filter === 'unread' ? c.unreadCount > 0 : filter === 'groups' ? c.type === 'group' : true));

  const menuItems = [
    { label: 'New group', icon: Users, onClick: () => onNavigate('newGroup') },
    { label: 'Starred messages', icon: Star, onClick: () => onNavigate('starred') },
    { label: 'Archived chats', icon: Archive, onClick: () => onNavigate('archived') },
    { label: 'Settings', icon: Settings, onClick: () => onNavigate('settings') },
    {
      label: 'Log out',
      icon: LogOut,
      danger: true,
      onClick: async () => (await ui.confirm({ title: 'Log out?', message: `You will be logged out of ${user.name}'s account on this device.`, confirmLabel: 'Log out', danger: true })) && logout(),
    },
  ];

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <header className="flex h-[60px] shrink-0 items-center gap-1 px-3 md:h-[64px]">
        {archived ? (
          <>
            <IconButton icon={ArrowLeft} label="Back" onClick={() => onNavigate('chats')} />
            <h1 className="flex-1 pl-2 text-[19px] font-semibold">Archived</h1>
          </>
        ) : (
          <>
            <h1 className={`flex-1 pl-2 text-[22px] font-bold ${isMobile ? 'text-brand-dark dark:text-ink' : ''}`}>{isMobile ? 'Chatly' : 'Chats'}</h1>
            {isMobile && <IconButton icon={Bell} label="Notifications" onClick={() => onNavigate('notifications')} badge={unreadCount} />}
            {!isMobile && <IconButton icon={MessageSquarePlus} label="New chat" onClick={() => onNavigate('newChat')} />}
            <Menu trigger={<IconButton icon={MoreVertical} label="Menu" />} items={menuItems} />
          </>
        )}
      </header>

      {!archived && <SearchInput value={q} onChange={setQ} placeholder="Search chats, people, messages" />}

      {!archived && !results && (
        <div className="flex gap-2 px-3 pb-2">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`rounded-full px-3 py-1 text-sm transition ${filter === f.id ? 'bg-brand/15 font-medium text-brand-dark dark:text-accent' : 'bg-panel-2 text-ink-2 hover:bg-hover'}`}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {results || searching ? (
          <SearchResults results={results} loading={searching} query={debounced} onDone={() => setQ('')} />
        ) : !loaded ? (
          <Skeleton rows={8} />
        ) : (
          <>
            {archived && <p className="px-6 py-3 text-center text-[13px] text-ink-2">These chats stay archived when new messages are received.</p>}
            {!archived && archivedCount > 0 && filter === 'all' && (
              <button onClick={() => onNavigate('archived')} className="flex h-12 w-full items-center gap-6 px-6 hover:bg-hover">
                <Archive size={20} className="text-brand" />
                <span className="flex-1 text-left">Archived</span>
                {archivedUnread > 0 && <span className="text-xs font-medium text-brand">{archivedUnread}</span>}
              </button>
            )}
            {filtered.map((c) => (
              <ChatListItem key={c.id} conv={c} active={c.id === activeId} meId={user.id} typing={typing[c.id]} onOpen={chat.openChat} onAction={onAction} />
            ))}
            {filtered.length === 0 &&
              (archived ? (
                <EmptyState icon={Archive} title="No archived chats" />
              ) : filter !== 'all' ? (
                <EmptyState icon={Search} title={filter === 'unread' ? 'No unread chats' : 'No groups yet'} />
              ) : (
                <EmptyState
                  icon={MessageCircle}
                  title="No chats yet"
                  text="Start a conversation with someone who uses Chatly."
                  action={
                    <button onClick={() => onNavigate('newChat')} className="mt-2 rounded-full bg-brand px-5 py-2 text-sm font-medium text-white">
                      Start a chat
                    </button>
                  }
                />
              ))}
          </>
        )}
      </div>

      {isMobile && !archived && (
        <button onClick={() => onNavigate('newChat')} aria-label="New chat" className="absolute right-4 bottom-4 grid h-14 w-14 place-items-center rounded-2xl bg-brand text-white shadow-lg active:scale-95">
          <MessageSquarePlus size={24} />
        </button>
      )}
    </div>
  );
}
