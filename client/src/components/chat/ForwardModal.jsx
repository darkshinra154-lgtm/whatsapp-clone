import { useState } from 'react';
import { Check, Send } from 'lucide-react';
import { useChatActions, useSortedConversations } from '../../context/ChatContext';
import { useUI } from '../../context/UIContext';
import { Avatar, Button, Modal, SearchInput } from '../common/ui';

export default function ForwardModal({ message, onClose }) {
  const chat = useChatActions();
  const ui = useUI();
  const list = [...useSortedConversations(), ...useSortedConversations({ archived: true })];
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState([]);
  const [busy, setBusy] = useState(false);

  const toggle = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 5 ? (ui.toast('You can forward to up to 5 chats'), s) : [...s, id]));
  const filtered = list.filter((c) => c.name.toLowerCase().includes(q.toLowerCase()));

  const send = async () => {
    setBusy(true);
    try {
      await chat.forward(message, selected);
      onClose();
    } catch (err) {
      ui.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Forward message to"
      padded={false}
      footer={
        <Button onClick={send} disabled={!selected.length} loading={busy}>
          <Send size={16} /> Forward{selected.length ? ` (${selected.length})` : ''}
        </Button>
      }
    >
      <div className="pt-3">
        <SearchInput value={q} onChange={setQ} placeholder="Search chats" />
      </div>
      <div className="max-h-[50vh] overflow-y-auto">
        {filtered.map((c) => {
          const on = selected.includes(c.id);
          const other = c.participants.find((p) => p.id === c.otherUserId);
          return (
            <button key={c.id} onClick={() => toggle(c.id)} className="flex w-full items-center gap-3 px-5 py-2.5 text-left hover:bg-hover">
              <span className={`grid h-5 w-5 place-items-center rounded border-2 ${on ? 'border-brand bg-brand text-white' : 'border-ink-2/50'}`}>{on && <Check size={14} />}</span>
              <Avatar user={other || { id: c.id, name: c.name, avatar: c.avatar }} group={c.type === 'group' && !c.avatar} size={40} />
              <span className="truncate">{c.name}</span>
            </button>
          );
        })}
        {!filtered.length && <p className="p-6 text-center text-sm text-ink-2">No chats found</p>}
      </div>
    </Modal>
  );
}
