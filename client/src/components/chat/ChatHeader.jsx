import { ArrowLeft, Phone, Video, Search, MoreVertical, Info, BellOff, Bell, Pin, PinOff, Archive, Eraser, Trash2, LogOut, Mic } from 'lucide-react';
import { useChatActions } from '../../context/ChatContext';
import { useCall } from '../../context/CallContext';
import { useUI } from '../../context/UIContext';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { groupApi } from '../../services/api';
import { Avatar, IconButton, Menu } from '../common/ui';
import { lastSeenText } from '../../utils/format';

export default function ChatHeader({ conversation: c, typing, onSearch }) {
  const chat = useChatActions();
  const { startCall, call } = useCall();
  const { user } = useAuth();
  const { connected } = useSocket();
  const ui = useUI();
  const other = c.type === 'private' ? c.participants.find((p) => p.id === c.otherUserId) : null;
  const typers = Object.values(typing || {});

  let subtitle;
  if (!connected) subtitle = 'connecting…';
  else if (typers.length) {
    const t = typers[0];
    const verb = t.kind === 'recording' ? 'recording audio…' : 'typing…';
    subtitle = (
      <span className="flex items-center gap-1 text-brand">
        {t.kind === 'recording' && <Mic size={13} />}
        {c.type === 'group' ? `${t.name.split(' ')[0]} is ${verb}` : verb}
      </span>
    );
  } else if (other) subtitle = lastSeenText(other) || 'tap here for contact info';
  else subtitle = c.participants.map((p) => (p.id === user.id ? 'You' : p.name)).join(', ');

  const action = async (name, extra) => {
    try {
      if (name === 'clear' && !(await ui.confirm({ title: 'Clear this chat?', message: 'Messages will be removed for you only.', confirmLabel: 'Clear chat', danger: true }))) return;
      if (name === 'delete' && !(await ui.confirm({ title: 'Delete this chat?', message: 'The chat and its messages will be removed for you only.', confirmLabel: 'Delete chat', danger: true }))) return;
      if (name === 'mute') {
        const hours = await ui.confirm({ title: 'Mute notifications', options: [{ label: '8 hours', value: 8 }, { label: '1 week', value: 168 }, { label: 'Always', value: -1 }] });
        if (!hours) return;
        extra = { muteHours: hours > 0 ? hours : 0 };
      }
      await chat.chatAction(c.id, name, extra);
      if (name === 'delete' || name === 'archive') chat.closeChat();
    } catch (err) {
      ui.error(err.message);
    }
  };

  const leave = async () => {
    if (!(await ui.confirm({ title: `Exit "${c.name}"?`, message: 'You will no longer receive messages from this group.', confirmLabel: 'Exit group', danger: true }))) return;
    try {
      await groupApi.leave(c.id);
      chat.removeConversation(c.id);
    } catch (err) {
      ui.error(err.message);
    }
  };

  const inCall = call.status !== 'idle' && call.status !== 'ended';

  return (
    <header className="z-10 flex h-[60px] shrink-0 items-center gap-1 border-l border-line bg-panel-2 px-2 md:h-[64px] md:px-4">
      <IconButton icon={ArrowLeft} label="Back" onClick={chat.closeChat} className="md:hidden" />
      <button onClick={() => chat.setInfoOpen(true)} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg py-1 text-left" title="Contact info">
        <Avatar user={other || { id: c.id, name: c.name, avatar: c.avatar }} group={c.type === 'group' && !c.avatar} size={40} />
        <div className="min-w-0">
          <div className="truncate text-[16px] font-medium">{c.name}</div>
          <div className="truncate text-[13px] text-ink-2">{subtitle}</div>
        </div>
      </button>
      {c.type === 'private' && (
        <>
          <IconButton icon={Video} label="Video call" disabled={inCall} onClick={() => startCall(c, 'video')} />
          <IconButton icon={Phone} label="Voice call" disabled={inCall} onClick={() => startCall(c, 'voice')} />
        </>
      )}
      <IconButton icon={Search} label="Search in chat" onClick={onSearch} className="hidden sm:grid" />
      <Menu
        trigger={<IconButton icon={MoreVertical} label="More options" />}
        items={[
          { label: c.type === 'group' ? 'Group info' : 'Contact info', icon: Info, onClick: () => chat.setInfoOpen(true) },
          { label: 'Search', icon: Search, onClick: onSearch },
          c.muted ? { label: 'Unmute notifications', icon: Bell, onClick: () => action('unmute') } : { label: 'Mute notifications', icon: BellOff, onClick: () => action('mute') },
          c.pinned ? { label: 'Unpin chat', icon: PinOff, onClick: () => action('unpin') } : { label: 'Pin chat', icon: Pin, onClick: () => action('pin') },
          { label: c.archived ? 'Unarchive chat' : 'Archive chat', icon: Archive, onClick: () => action(c.archived ? 'unarchive' : 'archive') },
          { label: 'Clear chat', icon: Eraser, onClick: () => action('clear') },
          c.type === 'private' ? { label: 'Delete chat', icon: Trash2, danger: true, onClick: () => action('delete') } : { label: 'Exit group', icon: LogOut, danger: true, onClick: leave },
        ]}
      />
    </header>
  );
}
