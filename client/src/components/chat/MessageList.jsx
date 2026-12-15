import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown, Lock } from 'lucide-react';
import { useChatActions, useChatState } from '../../context/ChatContext';
import { useUI } from '../../context/UIContext';
import MessageBubble from '../messages/MessageBubble';
import { Spinner } from '../common/ui';
import { dayLabel, isSameDay } from '../../utils/format';

export default function MessageList({ conversation, page, meId, onAction }) {
  const chat = useChatActions();
  const ui = useUI();
  const { jump } = useChatState();
  const scrollRef = useRef(null);
  const topRef = useRef(null);
  const stickToBottom = useRef(true);
  const prevHeight = useRef(null);
  const lastCount = useRef(0);
  const [showDown, setShowDown] = useState(false);
  const [newBelow, setNewBelow] = useState(0);
  const [highlight, setHighlight] = useState(null);

  const items = page?.items || [];
  const lastItem = items[items.length - 1];

  const scrollToBottom = useCallback((smooth = false) => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
    setNewBelow(0);
  }, []);

  // Keep the position when older messages are prepended, otherwise follow new messages
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (prevHeight.current !== null) {
      el.scrollTop += el.scrollHeight - prevHeight.current;
      prevHeight.current = null;
    } else if (stickToBottom.current || lastItem?.senderId === meId) {
      el.scrollTop = el.scrollHeight;
    } else if (items.length > lastCount.current && lastCount.current > 0) {
      setNewBelow((n) => n + (items.length - lastCount.current));
    }
    lastCount.current = items.length;
  }, [items.length, lastItem?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load older pages when the top sentinel becomes visible
  useEffect(() => {
    const el = topRef.current;
    if (!el || !page?.hasMore) return undefined;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !page.loading && items.length) {
          prevHeight.current = scrollRef.current.scrollHeight;
          chat.loadOlder(conversation.id).catch(() => (prevHeight.current = null));
        }
      },
      { root: scrollRef.current, rootMargin: '300px 0px 0px 0px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [page?.hasMore, page?.loading, items.length, conversation.id, chat]);

  // Jump to a message (from search / starred). Loads older pages until it is found.
  useEffect(() => {
    if (!jump || jump.convId !== conversation.id || !page?.loaded) return;
    let cancelled = false;
    (async () => {
      for (let i = 0; i < 25 && !cancelled; i++) {
        const el = scrollRef.current?.querySelector(`[data-mid="${jump.messageId}"]`);
        if (el) {
          stickToBottom.current = false;
          el.scrollIntoView({ block: 'center', behavior: 'smooth' });
          setHighlight(jump.messageId);
          setTimeout(() => setHighlight(null), 1800);
          chat.clearJump();
          return;
        }
        const r = await chat.loadOlder(conversation.id).catch(() => null);
        if (!r || !r.messages?.length) break;
        await new Promise((res) => setTimeout(res, 80)); // let React render the older page
      }
      if (!cancelled) {
        ui.toast('Message not found');
        chat.clearJump();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [jump, page?.loaded, conversation.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const onScroll = () => {
    const el = scrollRef.current;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottom.current = distance < 120;
    setShowDown(distance > 400);
    if (distance < 120) setNewBelow(0);
  };

  if (!page || (!page.loaded && page.loading)) {
    return (
      <div className="grid flex-1 place-items-center">
        <Spinner />
      </div>
    );
  }
  if (page.error && !items.length) return <div className="grid flex-1 place-items-center p-6 text-sm text-danger">{page.error}</div>;

  return (
    <>
      <div ref={scrollRef} onScroll={onScroll} className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-[3%] py-3 md:px-[6%]">
        <div ref={topRef} />
        {page.loading && page.hasMore && (
          <div className="flex justify-center py-2">
            <Spinner size={20} />
          </div>
        )}
        {!page.hasMore && (
          <div className="mx-auto my-3 flex max-w-md items-start gap-2 rounded-lg bg-system px-3 py-2 text-center text-[12.5px] text-system-ink shadow-sm">
            <Lock size={13} className="mt-0.5 shrink-0" />
            <span>Messages are stored securely on the Chatly server and are only visible to members of this chat.</span>
          </div>
        )}
        {items.map((m, i) => {
          const prev = items[i - 1];
          const newDay = !prev || !isSameDay(prev.createdAt, m.createdAt);
          const first = newDay || !prev || prev.senderId !== m.senderId || prev.type === 'system' || new Date(m.createdAt) - new Date(prev.createdAt) > 5 * 60e3;
          return (
            <Fragment key={m.clientId || m.id}>
              {newDay && (
                <div className="sticky top-1 z-[5] my-3 flex justify-center">
                  <span className="rounded-lg bg-panel px-3 py-1.5 text-[12.5px] text-ink-2 shadow-sm">{dayLabel(m.createdAt)}</span>
                </div>
              )}
              <MessageBubble message={m} conversation={conversation} mine={m.senderId === meId} first={first} meId={meId} highlight={highlight === m.id} onAction={onAction} />
            </Fragment>
          );
        })}
      </div>
      {(showDown || newBelow > 0) && (
        <button onClick={() => scrollToBottom(true)} aria-label="Scroll to latest" className="absolute right-4 bottom-4 z-10 grid h-11 w-11 place-items-center rounded-full bg-panel text-icon shadow-lg">
          <ChevronDown size={22} />
          {newBelow > 0 && <span className="absolute -top-2 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[11px] font-semibold text-white">{newBelow}</span>}
        </button>
      )}
    </>
  );
}
