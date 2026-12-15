import { SearchX } from 'lucide-react';
import { useChatActions } from '../../context/ChatContext';
import { useAuth } from '../../context/AuthContext';
import { useUI } from '../../context/UIContext';
import { Avatar, EmptyState, Skeleton } from '../common/ui';
import { listTime, messagePreview } from '../../utils/format';

function Highlight({ text = '', query }) {
  if (!query) return text;
  const i = text.toLowerCase().indexOf(query.toLowerCase());
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded bg-transparent font-semibold text-brand">{text.slice(i, i + query.length)}</mark>
      {text.slice(i + query.length)}
    </>
  );
}

const Title = ({ children }) => <div className="px-6 pt-4 pb-2 text-[13px] font-medium tracking-wide text-brand uppercase">{children}</div>;

export default function SearchResults({ results, loading, query, onDone }) {
  const chat = useChatActions();
  const { user } = useAuth();
  const ui = useUI();
  if (loading && !results) return <Skeleton rows={5} />;
  if (results?.error) return <p className="p-6 text-center text-sm text-danger">{results.error}</p>;
  const { chats = [], groups = [], users = [], messages = [] } = results || {};
  if (!chats.length && !groups.length && !users.length && !messages.length) return <EmptyState icon={SearchX} title="No results" text={`Nothing found for "${query}"`} />;

  const open = (id) => {
    chat.openChat(id);
    onDone?.();
  };
  const startWith = async (u) => {
    try {
      await chat.startPrivateChat(u.id);
      onDone?.();
    } catch (e) {
      ui.error(e.message);
    }
  };

  const Row = ({ avatar, title, subtitle, right, onClick }) => (
    <button onClick={onClick} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-hover">
      {avatar}
      <div className="min-w-0 flex-1">
        <div className="truncate text-[15px]">{title}</div>
        {subtitle && <div className="truncate text-[13px] text-ink-2">{subtitle}</div>}
      </div>
      {right && <span className="shrink-0 text-xs text-ink-2">{right}</span>}
    </button>
  );

  return (
    <div className="pb-4">
      {chats.length > 0 && <Title>Chats</Title>}
      {chats.map((c) => (
        <Row key={c.id} onClick={() => open(c.id)} avatar={<Avatar user={c.participants.find((p) => p.id === c.otherUserId)} size={44} />} title={<Highlight text={c.name} query={query} />} subtitle={c.lastMessage ? messagePreview(c.lastMessage, user.id) : ''} />
      ))}
      {groups.length > 0 && <Title>Groups</Title>}
      {groups.map((g) => (
        <Row key={g.id} onClick={() => open(g.id)} avatar={<Avatar name={g.name} src={g.avatar?.thumbnailUrl} group={!g.avatar} size={44} />} title={<Highlight text={g.name} query={query} />} subtitle={`${g.participants.length} members`} />
      ))}
      {users.length > 0 && <Title>People</Title>}
      {users.map((u) => (
        <Row key={u.id} onClick={() => startWith(u)} avatar={<Avatar user={u} size={44} />} title={<Highlight text={u.name} query={query} />} subtitle={`@${u.username}${u.about ? ` · ${u.about}` : ''}`} />
      ))}
      {messages.length > 0 && <Title>Messages</Title>}
      {messages.map((m) => (
        <Row
          key={m.id}
          onClick={() => {
            chat.jumpTo(m.conversationId, m.id);
            onDone?.();
          }}
          avatar={null}
          title={<span className="text-[13px] text-ink-2">{m.conversationName}{m.conversationType === 'group' && m.senderName ? ` · ${m.senderId === user.id ? 'You' : m.senderName}` : ''}</span>}
          subtitle={<span className="text-[14.5px] text-ink"><Highlight text={m.text} query={query} /></span>}
          right={listTime(m.createdAt)}
        />
      ))}
    </div>
  );
}
