import { useCallback, useEffect, useState } from 'react';
import { Phone, Video, PhoneIncoming, PhoneOutgoing, PhoneMissed, Info } from 'lucide-react';
import { callApi } from '../../services/api';
import { useCall } from '../../context/CallContext';
import { useChatActions, useChatState } from '../../context/ChatContext';
import { useUI } from '../../context/UIContext';
import { useSocketEvent } from '../../context/SocketContext';
import { Avatar, EmptyState, IconButton, SectionHeader, Skeleton } from '../common/ui';
import { formatDuration, listTime } from '../../utils/format';

export default function CallsSection() {
  const [calls, setCalls] = useState(null);
  const [turn, setTurn] = useState(null);
  const { startCall, call } = useCall();
  const { conversations } = useChatState();
  const chat = useChatActions();
  const ui = useUI();

  const load = useCallback(() => callApi.history().then((r) => setCalls(r.calls)).catch((e) => ui.error(e.message)), [ui]);
  useEffect(() => {
    load();
    callApi.config().then((c) => setTurn(c.turnConfigured)).catch(() => {});
  }, [load]);
  useSocketEvent('call:end', useCallback(() => setTimeout(load, 800), [load]));

  const callBack = async (c, type) => {
    try {
      const conv = conversations[c.conversationId] || (await chat.fetchConversation(c.conversationId));
      startCall(conv, type);
    } catch (e) {
      ui.error(e.message);
    }
  };

  const busy = call.status !== 'idle' && call.status !== 'ended';

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <SectionHeader title="Calls" />
      <div className="min-h-0 flex-1 overflow-y-auto">
        {turn === false && (
          <p className="mx-4 mb-2 flex items-start gap-2 rounded-lg bg-panel-2 p-3 text-xs text-ink-2">
            <Info size={14} className="mt-0.5 shrink-0" /> Calls connect directly between devices using STUN. On strict networks (some mobile data or university Wi-Fi) a TURN server is needed – see README.
          </p>
        )}
        {calls === null ? (
          <Skeleton rows={6} />
        ) : calls.length === 0 ? (
          <EmptyState icon={Phone} title="No calls yet" text="Open a chat and tap the phone or video icon to call someone." />
        ) : (
          <>
            <div className="px-6 pt-2 pb-2 text-[13px] font-medium tracking-wide text-brand uppercase">Recent</div>
            {calls.map((c) => {
              const missed = c.direction === 'incoming' && ['missed', 'rejected', 'busy'].includes(c.status);
              const DirIcon = missed ? PhoneMissed : c.direction === 'incoming' ? PhoneIncoming : PhoneOutgoing;
              return (
                <div key={c.id} className="flex items-center gap-3 px-4 py-2.5 hover:bg-hover">
                  <button onClick={() => chat.openChat(c.conversationId)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    <Avatar user={c.peer} size={46} />
                    <div className="min-w-0 flex-1">
                      <div className={`truncate text-[16px] ${missed ? 'text-danger' : ''}`}>{c.peer?.name}</div>
                      <div className="flex items-center gap-1.5 text-[13px] text-ink-2">
                        <DirIcon size={14} className={missed ? 'text-danger' : c.status === 'completed' ? 'text-brand' : ''} />
                        {listTime(c.startedAt)}
                        {c.status === 'completed' && ` · ${formatDuration(c.duration)}`}
                        {c.status === 'rejected' && ' · Declined'}
                        {c.direction === 'outgoing' && c.status === 'missed' && ' · No answer'}
                      </div>
                    </div>
                  </button>
                  <IconButton icon={c.type === 'video' ? Video : Phone} label={`${c.type} call ${c.peer?.name}`} disabled={busy} onClick={() => callBack(c, c.type)} className="text-brand" />
                </div>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}
