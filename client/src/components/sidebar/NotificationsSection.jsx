import { useEffect } from 'react';
import { Bell, CheckCheck, Trash2, MessageCircle, Users, PhoneMissed, PhoneIncoming, UserPlus, CircleDashed, X } from 'lucide-react';
import { useNotifications } from '../../context/NotificationContext';
import { useUI } from '../../context/UIContext';
import { EmptyState, IconButton, SectionHeader, Skeleton } from '../common/ui';
import { relativeTime } from '../../utils/format';

const ICONS = { message: MessageCircle, group_message: Users, call_missed: PhoneMissed, call_incoming: PhoneIncoming, group_added: UserPlus, status: CircleDashed };

export default function NotificationsSection({ onBack }) {
  const n = useNotifications();
  const ui = useUI();
  useEffect(() => {
    n.load().catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const permission = typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <SectionHeader
        title="Notifications"
        onBack={onBack}
        actions={
          n.items.length > 0 && (
            <>
              <IconButton icon={CheckCheck} label="Mark all as read" onClick={() => n.markAllRead().catch((e) => ui.error(e.message))} />
              <IconButton
                icon={Trash2}
                label="Clear all"
                onClick={async () => (await ui.confirm({ title: 'Clear all notifications?', confirmLabel: 'Clear', danger: true })) && n.clear().catch((e) => ui.error(e.message))}
              />
            </>
          )
        }
      />
      {permission === 'default' && (
        <button onClick={n.requestBrowserPermission} className="mx-4 mb-2 flex items-center gap-3 rounded-lg bg-brand/10 p-3 text-left text-sm">
          <Bell size={18} className="text-brand" /> Turn on desktop notifications to know about new messages when Chatly is in the background.
        </button>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {n.loading && !n.items.length ? (
          <Skeleton rows={5} />
        ) : n.items.length === 0 ? (
          <EmptyState icon={Bell} title="You're all caught up" text="New messages, missed calls and group invites will appear here." />
        ) : (
          n.items.map((item) => {
            const Icon = ICONS[item.type] || Bell;
            return (
              <div key={item.id} className={`group flex items-start gap-3 border-b border-line px-4 py-3 hover:bg-hover ${item.isRead ? '' : 'bg-brand/5'}`}>
                <button onClick={() => n.open(item)} className="flex min-w-0 flex-1 items-start gap-3 text-left">
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${item.type === 'call_missed' ? 'bg-danger/10 text-danger' : 'bg-brand/10 text-brand'}`}>
                    <Icon size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-medium">{item.conversationName || item.sender?.name || 'Chatly'}</span>
                      {item.count > 1 && <span className="rounded-full bg-brand px-1.5 text-[11px] text-white">{item.count}</span>}
                      {!item.isRead && <span className="h-2 w-2 shrink-0 rounded-full bg-brand" />}
                    </div>
                    <div className="line-clamp-2 text-sm text-ink-2">{item.count > 1 ? `${item.count} new messages · ${item.text}` : item.text}</div>
                    <div className="mt-0.5 text-xs text-ink-2">{relativeTime(item.createdAt)}</div>
                  </div>
                </button>
                <IconButton icon={X} label="Remove notification" size={16} className="h-8 w-8 opacity-60 hover:opacity-100" onClick={() => n.remove(item.id).catch((e) => ui.error(e.message))} />
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
