import { memo } from 'react';
import { BellOff, Pin, ChevronDown, Archive, ArchiveRestore, PinOff, Bell, Trash2, CheckCheck, Mic } from 'lucide-react';
import { Avatar, Menu } from '../common/ui';
import { Ticks } from '../messages/Ticks';
import { listTime, messagePreview } from '../../utils/format';

function ChatListItem({ conv, active, meId, typing, onOpen, onAction }) {
  const last = conv.lastMessage;
  const other = conv.type === 'private' ? conv.participants.find((p) => p.id === conv.otherUserId) : null;
  const typers = Object.values(typing || {});
  let preview;
  if (typers.length) {
    const t = typers[0];
    const verb = t.kind === 'recording' ? 'recording audio…' : 'typing…';
    preview = (
      <span className="flex items-center gap-1 text-brand">
        {t.kind === 'recording' && <Mic size={14} />}
        {conv.type === 'group' ? `${t.name.split(' ')[0]} is ${verb}` : verb}
      </span>
    );
  } else if (last) {
    const mine = last.senderId === meId;
    const who = conv.type === 'group' && !mine && last.type !== 'system' && last.type !== 'call' ? `${(last.senderName || conv.participants.find((p) => p.id === last.senderId)?.name || '').split(' ')[0]}: ` : '';
    preview = (
      <span className="flex min-w-0 items-center gap-1">
        {mine && !last.deleted && !['system', 'call'].includes(last.type) && <Ticks status={last.status} />}
        <span className="truncate">
          {who}
          {messagePreview(last, meId)}
        </span>
      </span>
    );
  } else preview = conv.type === 'group' ? <span>{conv.description || 'Group created'}</span> : <span className="italic">Start chatting</span>;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onOpen(conv.id)}
      onKeyDown={(e) => e.key === 'Enter' && onOpen(conv.id)}
      className={`group flex h-[72px] cursor-pointer items-center gap-3 pl-3 outline-none ${active ? 'bg-active' : 'hover:bg-hover focus-visible:bg-hover'}`}
    >
      <Avatar user={other || { id: conv.id, name: conv.name, avatar: conv.avatar }} group={conv.type === 'group' && !conv.avatar} size={49} online={other?.isOnline} />
      <div className="flex h-full min-w-0 flex-1 flex-col justify-center gap-0.5 border-b border-line pr-3">
        <div className="flex items-baseline gap-2">
          <span className="min-w-0 flex-1 truncate text-[16px]">{conv.name}</span>
          <span className={`shrink-0 text-xs ${conv.unreadCount && !conv.muted ? 'font-medium text-brand' : 'text-ink-2'}`}>{listTime(last?.createdAt || conv.lastMessageAt)}</span>
        </div>
        <div className="flex items-center gap-1.5 text-sm text-ink-2">
          <div className="min-w-0 flex-1 truncate">{preview}</div>
          {conv.muted && <BellOff size={15} className="shrink-0" />}
          {conv.pinned && <Pin size={15} className="shrink-0 rotate-45" />}
          {conv.unreadCount > 0 && (
            <span className={`grid h-5 min-w-5 shrink-0 place-items-center rounded-full px-1.5 text-[11px] font-semibold text-white ${conv.muted ? 'bg-ink-2' : 'bg-brand'}`}>
              {conv.unreadCount > 99 ? '99+' : conv.unreadCount}
            </span>
          )}
          <span onClick={(e) => e.stopPropagation()} className="shrink-0 opacity-100 md:w-0 md:overflow-hidden md:opacity-0 md:transition-all md:group-hover:w-6 md:group-hover:opacity-100">
            <Menu
              trigger={
                <button aria-label="Chat options" className="grid h-6 w-6 place-items-center text-icon">
                  <ChevronDown size={18} />
                </button>
              }
              items={[
                conv.archived ? { label: 'Unarchive chat', icon: ArchiveRestore, onClick: () => onAction(conv.id, 'unarchive') } : { label: 'Archive chat', icon: Archive, onClick: () => onAction(conv.id, 'archive') },
                !conv.archived && (conv.pinned ? { label: 'Unpin chat', icon: PinOff, onClick: () => onAction(conv.id, 'unpin') } : { label: 'Pin chat', icon: Pin, onClick: () => onAction(conv.id, 'pin') }),
                conv.muted ? { label: 'Unmute notifications', icon: Bell, onClick: () => onAction(conv.id, 'unmute') } : { label: 'Mute notifications', icon: BellOff, onClick: () => onAction(conv.id, 'mute') },
                conv.unreadCount > 0 && { label: 'Mark as read', icon: CheckCheck, onClick: () => onAction(conv.id, 'read') },
                conv.type === 'private' && { label: 'Delete chat', icon: Trash2, danger: true, onClick: () => onAction(conv.id, 'delete') },
              ]}
            />
          </span>
        </div>
      </div>
    </div>
  );
}

export default memo(ChatListItem);
