import { useEffect, useState } from 'react';
import { CheckCheck } from 'lucide-react';
import { messageApi } from '../../services/api';
import { Avatar, Modal, Spinner } from '../common/ui';
import { relativeTime, messagePreview } from '../../utils/format';

export default function MessageInfoModal({ message, conversation, onClose }) {
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    messageApi.info(message.id).then(setInfo).catch((e) => setError(e.message));
  }, [message.id]);

  const List = ({ title, rows, blue }) => (
    <div className="mt-4">
      <div className="mb-2 flex items-center gap-2 text-sm font-medium">
        <CheckCheck size={18} className={blue ? 'text-tick' : 'text-ink-2'} /> {title}
      </div>
      {rows.length ? (
        rows.map((r) => (
          <div key={r.userId} className="flex items-center gap-3 py-1.5">
            <Avatar user={conversation.participants.find((p) => p.id === r.userId) || { id: r.userId, name: r.name }} size={36} />
            <div className="flex-1 text-sm">{r.name}</div>
            <div className="text-xs text-ink-2">{relativeTime(r.at)}</div>
          </div>
        ))
      ) : (
        <p className="text-sm text-ink-2">—</p>
      )}
    </div>
  );

  return (
    <Modal open onClose={onClose} title="Message info">
      <div className="rounded-lg bg-bubble-out px-3 py-2 text-sm">{messagePreview(message)}</div>
      {error && <p className="mt-4 text-sm text-danger">{error}</p>}
      {!info && !error && (
        <div className="grid place-items-center p-6">
          <Spinner />
        </div>
      )}
      {info && (
        <>
          <List title="Read by" rows={info.readBy} blue />
          <List title="Delivered to" rows={info.deliveredTo.filter((d) => !info.readBy.some((r) => r.userId === d.userId))} />
        </>
      )}
    </Modal>
  );
}
