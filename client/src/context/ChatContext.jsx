import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { conversationApi, messageApi, uploadApi } from '../services/api';
import { useAuth } from './AuthContext';
import { useSocket, useSocketEvent } from './SocketContext';

const ChatContext = createContext(null);

let clientSeq = 0;
const newClientId = () => `tmp-${Date.now().toString(36)}-${(clientSeq += 1)}`;
const byIndex = (list) => Object.fromEntries(list.map((c) => [c.id, c]));

const patchItem = (items, id, patch) => items.map((m) => (m.id === id ? { ...m, ...patch } : m));

export function ChatProvider({ children }) {
  const { user } = useAuth();
  const { socket, connected } = useSocket();
  const [conversations, setConversations] = useState({});
  const [messages, setMessages] = useState({}); // conversationId -> { items, hasMore, loading }
  const [typing, setTyping] = useState({}); // conversationId -> { userId: { name, kind } }
  const [activeId, setActiveId] = useState(null);
  const [infoOpen, setInfoOpen] = useState(false);
  const [jump, setJump] = useState(null); // { conversationId, messageId }
  const [loaded, setLoaded] = useState(false);
  const activeRef = useRef(null);
  activeRef.current = activeId;
  const conversationsRef = useRef({});
  conversationsRef.current = conversations;

  /* ------------------------------ loading ------------------------------ */
  useEffect(() => {
    if (!user?.id) {
      setConversations({});
      setMessages({});
      setActiveId(null);
      setLoaded(false);
      return undefined;
    }
    let cancelled = false;
    conversationApi
      .list()
      .then((r) => {
        if (!cancelled) {
          setConversations(byIndex(r.conversations || []));
          setLoaded(true);
        }
      })
      .catch(() => !cancelled && setLoaded(true));
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const upsertConversation = useCallback((conv) => {
    if (!conv?.id) return;
    setConversations((prev) => ({ ...prev, [conv.id]: { ...prev[conv.id], ...conv } }));
  }, []);

  const removeConversation = useCallback((id) => {
    setConversations((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setMessages((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setActiveId((cur) => (cur === id ? null : cur));
  }, []);

  const fetchPage = useCallback(async (conversationId, before) => {
    const r = await messageApi.list(conversationId, before ? { before, limit: 40 } : { limit: 40 });
    setMessages((prev) => {
      const page = prev[conversationId] || { items: [], hasMore: false, loading: false };
      const known = new Set(page.items.map((m) => m.id));
      const fresh = r.messages.filter((m) => !known.has(m.id));
      const items = before ? [...fresh, ...page.items] : [...fresh, ...page.items.filter((m) => m.pending)];
      return { ...prev, [conversationId]: { items, hasMore: r.hasMore, loading: false } };
    });
    return r;
  }, []);

  const loadOlder = useCallback(
    async (conversationId) => {
      let page;
      setMessages((prev) => {
        page = prev[conversationId];
        return page ? { ...prev, [conversationId]: { ...page, loading: true } } : prev;
      });
      if (!page?.items.length) return;
      const oldest = page.items.find((m) => !m.pending);
      return fetchPage(conversationId, oldest?.id);
    },
    [fetchPage]
  );

  const openChat = useCallback(
    async (conversationId) => {
      setActiveId(conversationId);
      setInfoOpen(false);
      setJump(null);
      try {
        const r = await conversationApi.get(conversationId);
        upsertConversation(r.conversation);
      } catch {
        /* conversation stays as it is; the UI shows the loading pane */
      }
      socket?.emit('conversation:join', { conversationId });
      if (!messages[conversationId]) {
        setMessages((prev) => ({ ...prev, [conversationId]: { items: [], hasMore: false, loading: true } }));
        try {
          await fetchPage(conversationId);
        } catch {
          setMessages((prev) => ({ ...prev, [conversationId]: { ...(prev[conversationId] || { items: [] }), hasMore: false, loading: false } }));
        }
      }
      conversationApi.read(conversationId).catch(() => {});
      setConversations((prev) => (prev[conversationId]?.unreadCount ? { ...prev, [conversationId]: { ...prev[conversationId], unreadCount: 0 } } : prev));
      socket?.emit('message:read', { conversationId });
    },
    [fetchPage, messages, socket, upsertConversation]
  );

  const closeChat = useCallback(() => {
    setActiveId(null);
    setInfoOpen(false);
  }, []);

  const fetchConversation = useCallback(
    async (conversationId) => {
      const r = await conversationApi.get(conversationId);
      upsertConversation(r.conversation);
      return r.conversation;
    },
    [upsertConversation]
  );

  /* ------------------------------ sending ------------------------------ */
  const sendOptimistic = useCallback((conversationId, draft) => {
    const clientId = newClientId();
    const optimistic = {
      id: clientId,
      clientId,
      conversationId,
      senderId: draft.senderId,
      senderName: draft.senderName,
      createdAt: new Date().toISOString(),
      status: 'pending',
      pending: true,
      progress: 0,
      ...draft,
    };
    setMessages((prev) => {
      const page = prev[conversationId] || { items: [], hasMore: false, loading: false };
      return { ...prev, [conversationId]: { ...page, items: [...page.items, optimistic] } };
    });
    setConversations((prev) => {
      const c = prev[conversationId];
      if (!c) return prev;
      return { ...prev, [conversationId]: { ...c, lastMessage: optimistic, lastMessageAt: optimistic.createdAt } };
    });
    return clientId;
  }, []);

  const resolveOptimistic = useCallback((conversationId, clientId, message) => {
    setMessages((prev) => {
      const page = prev[conversationId];
      if (!page) return prev;
      let items = page.items;
      const idx = items.findIndex((m) => m.clientId === clientId);
      if (idx >= 0) {
        items = items.map((m) => (m.clientId === clientId ? { ...m, ...message, pending: false, progress: undefined, failed: false } : m));
      } else if (!items.some((m) => m.id === message.id)) {
        items = [...items, { ...message, pending: false }];
      }
      return { ...prev, [conversationId]: { ...page, items } };
    });
    setConversations((prev) => {
      const c = prev[conversationId];
      if (!c || c.lastMessage?.pending) return c?.lastMessage?.clientId === clientId ? { ...prev, [conversationId]: { ...c, lastMessage: message, lastMessageAt: message.createdAt } } : prev;
      return prev;
    });
  }, []);

  const failOptimistic = useCallback((conversationId, clientId) => {
    setMessages((prev) => {
      const page = prev[conversationId];
      if (!page) return prev;
      return { ...prev, [conversationId]: { ...page, items: patchItem(page.items, clientId, { pending: false, failed: true, status: 'failed' }) } };
    });
  }, []);

  const discardFailed = useCallback((conversationId, clientId) => {
    setMessages((prev) => {
      const page = prev[conversationId];
      if (!page) return prev;
      return { ...prev, [conversationId]: { ...page, items: page.items.filter((m) => m.clientId !== clientId) } };
    });
  }, []);

  const sendText = useCallback(
    (conversationId, text, replyTo) => {
      const me = user;
      const clientId = sendOptimistic(conversationId, {
        type: 'text',
        text,
        replyTo: replyTo ? { ...replyTo } : null,
        senderId: me.id,
        senderName: me.name,
      });
      socket
        ?.timeout(15000)
        .emit('message:send', { conversationId, type: 'text', text, replyTo: replyTo?.id || undefined, clientId }, (err, res) => {
          if (err || !res?.ok) failOptimistic(conversationId, clientId);
          else resolveOptimistic(conversationId, clientId, res.message);
        });
    },
    [failOptimistic, resolveOptimistic, sendOptimistic, socket, user]
  );

  const sendMedia = useCallback(
    (conversationId, file, { type, caption = '', duration, replyTo } = {}) => {
      const me = user;
      const clientId = sendOptimistic(conversationId, {
        type,
        text: caption,
        replyTo: replyTo ? { ...replyTo } : null,
        senderId: me.id,
        senderName: me.name,
        media: { fileName: file.name, size: file.size, duration },
      });
      const setProgress = (p) =>
        setMessages((prev) => {
          const page = prev[conversationId];
          if (!page) return prev;
          return { ...prev, [conversationId]: { ...page, items: patchItem(page.items, clientId, { progress: p }) } };
        });
      (async () => {
        try {
          const uploaded = await uploadApi.upload(file, { onProgress: setProgress, duration });
          socket
            ?.timeout(30000)
            .emit(
              'message:send',
              { conversationId, type, text: caption, mediaToken: uploaded.mediaToken, replyTo: replyTo?.id || undefined, clientId },
              (err, res) => {
                if (err || !res?.ok) failOptimistic(conversationId, clientId);
                else resolveOptimistic(conversationId, clientId, res.message);
              }
            );
        } catch {
          failOptimistic(conversationId, clientId);
        }
      })();
    },
    [failOptimistic, resolveOptimistic, sendOptimistic, socket, user]
  );

  const sendTyping = useCallback(
    (conversationId, isTyping, kind = 'typing') => {
      socket?.emit(isTyping ? 'typing:start' : 'typing:stop', { conversationId, kind });
    },
    [socket]
  );

  /** Applies a server delete payload ({conversationId, messageId, scope}) to the local state. */
  const applyDelete = useCallback((res) => {
    setMessages((prev) => {
      const page = prev[res.conversationId];
      if (!page) return prev;
      const items = res.scope === 'me' ? page.items.filter((m) => m.id !== res.messageId) : patchItem(page.items, res.messageId, { deleted: true, text: '', media: null, reactions: [] });
      return { ...prev, [res.conversationId]: { ...page, items } };
    });
    setConversations((prev) => {
      const c = prev[res.conversationId];
      if (!c || c.lastMessage?.id !== res.messageId) return prev;
      return { ...prev, [res.conversationId]: { ...c, lastMessage: { ...c.lastMessage, deleted: true, text: '', media: null } } };
    });
    return res;
  }, []);

  const editMessage = useCallback(
    async (msg, text) => {
      const res = await new Promise((resolve, reject) =>
        socket.timeout(15000).emit('message:edit', { messageId: msg.id, text }, (err, r) => (err || !r?.ok ? reject(new Error(r?.error || 'Edit failed')) : resolve(r)))
      );
      const patch = { text: res.text, editedAt: res.editedAt };
      setMessages((prev) => {
        const page = prev[res.conversationId];
        return page ? { ...prev, [res.conversationId]: { ...page, items: patchItem(page.items, res.messageId, patch) } } : prev;
      });
      setConversations((prev) => {
        const c = prev[res.conversationId];
        return c?.lastMessage?.id === res.messageId ? { ...prev, [res.conversationId]: { ...c, lastMessage: { ...c.lastMessage, ...patch } } } : prev;
      });
      return res;
    },
    [socket]
  );

  const deleteMessage = useCallback(
    async (msg, scope) => {
      const res = await new Promise((resolve, reject) =>
        socket.timeout(15000).emit('message:delete', { messageId: msg.id, scope }, (err, r) => (err || !r?.ok ? reject(new Error(r?.error || 'Delete failed')) : resolve(r)))
      );
      return applyDelete(res);
    },
    [applyDelete, socket]
  );

  const react = useCallback(
    async (msg, emoji) => {
      const res = await new Promise((resolve, reject) =>
        socket.timeout(15000).emit('message:reaction', { messageId: msg.id, emoji }, (err, r) => (err || !r?.ok ? reject(new Error(r?.error || 'Reaction failed')) : resolve(r)))
      );
      setMessages((prev) => {
        const page = prev[res.conversationId];
        return page ? { ...prev, [res.conversationId]: { ...page, items: patchItem(page.items, res.messageId, { reactions: res.reactions }) } } : prev;
      });
      return res;
    },
    [socket]
  );

  const toggleStar = useCallback(async (msg) => {
    const r = await messageApi.star(msg.id);
    const updated = r.message || msg;
    setMessages((prev) => {
      const page = prev[updated.conversationId || msg.conversationId];
      return page ? { ...prev, [updated.conversationId || msg.conversationId]: { ...page, items: patchItem(page.items, updated.id, { starred: updated.starred }) } } : prev;
    });
    return updated;
  }, []);

  const forward = useCallback(
    async (msg, conversationIds) => {
      const r = await messageApi.forward(msg.id, conversationIds);
      for (const m of r.messages || []) {
        if (messages[m.conversationId]) resolveOptimistic(m.conversationId, `none-${m.id}`, m);
      }
      return r.messages;
    },
    [messages, resolveOptimistic]
  );

  const jumpTo = useCallback(
    async (conversationId, messageId) => {
      if (activeRef.current !== conversationId) await openChat(conversationId);
      let found = false;
      for (let i = 0; i < 12 && !found; i += 1) {
        found = await new Promise((resolve) => {
          setMessages((prev) => {
            const page = prev[conversationId];
            resolve(!!page?.items.some((m) => m.id === messageId));
            return prev;
          });
        });
        if (found) break;
        const page = messages[conversationId];
        if (!page?.hasMore) break;
        await loadOlder(conversationId);
      }
      setJump({ conversationId, messageId, at: Date.now() });
    },
    [loadOlder, messages, openChat]
  );

  const markRead = useCallback(
    (conversationId) => {
      setConversations((prev) => (prev[conversationId]?.unreadCount ? { ...prev, [conversationId]: { ...prev[conversationId], unreadCount: 0 } } : prev));
      conversationApi.read(conversationId).catch(() => {});
      socket?.emit('message:read', { conversationId });
    },
    [socket]
  );

  const startPrivateChat = useCallback(
    async (userId) => {
      const r = await conversationApi.openPrivate(userId);
      if (r?.conversation) upsertConversation(r.conversation);
      await openChat(r.conversation.id);
      return r.conversation;
    },
    [openChat, upsertConversation]
  );

  const clearJump = useCallback(() => setJump(null), []);

  const chatAction = useCallback(
    async (conversationId, action, extra = {}) => {
      const r = await conversationApi.action(conversationId, action, extra);
      if (r?.conversation) upsertConversation(r.conversation);
      return r;
    },
    [upsertConversation]
  );


  /* --------------------------- socket events --------------------------- */
  // New message from anyone (including me on another device). The server emits
  // the serialized message directly (with an optional clientId).
  useSocketEvent('message:new', (raw) => {
    const message = raw?.message || raw;
    const clientId = raw?.clientId;
    if (!message?.id) return;
    const conversationId = message.conversationId;
    // A conversation created after our list loaded (e.g. someone started a new chat
    // with us) is unknown: fetch it so the row appears in the list.
    if (!conversationsRef.current[conversationId]) {
      conversationApi.get(conversationId).then((r) => upsertConversation(r.conversation)).catch(() => {});
    }
    setMessages((prev) => {
      const page = prev[conversationId];
      if (!page) return prev; // history not loaded yet; it will arrive via fetchPage
      if (page.items.some((m) => m.id === message.id || (clientId && m.clientId === clientId))) {
        return clientId ? { ...prev, [conversationId]: { ...page, items: patchItem(page.items, clientId, { ...message, pending: false }) } } : prev;
      }
      return { ...prev, [conversationId]: { ...page, items: [...page.items, { ...message, pending: false }] } };
    });
    setConversations((prev) => {
      const c = prev[conversationId];
      if (!c) return prev;
      const isActive = activeRef.current === conversationId && document.visibilityState === 'visible';
      const mine = message.senderId === user?.id;
      return {
        ...prev,
        [conversationId]: {
          ...c,
          lastMessage: message,
          lastMessageAt: message.createdAt,
          unreadCount: mine || isActive ? c.unreadCount : (c.unreadCount || 0) + 1,
        },
      };
    });
    if (activeRef.current === conversationId && document.visibilityState === 'visible' && message.senderId !== user?.id) {
      conversationApi.read(conversationId).catch(() => {});
      socket?.emit('message:read', { conversationId });
    }
  });

  const applyUpdates = useCallback((conversationId, updates) => {
    if (!updates?.length) return;
    setMessages((prev) => {
      const page = prev[conversationId];
      if (!page) return prev;
      const map = Object.fromEntries(updates.map((u) => [u.id, u.status]));
      return { ...prev, [conversationId]: { ...page, items: page.items.map((m) => (map[m.id] ? { ...m, status: map[m.id] } : m)) } };
    });
  }, []);

  useSocketEvent('message:delivered', ({ conversationId, updates }) => applyUpdates(conversationId, updates));
  useSocketEvent('message:read', ({ conversationId, updates }) => applyUpdates(conversationId, updates));

  useSocketEvent('message:edit', (res) => {
    if (!res?.messageId) return;
    const patch = { text: res.text, editedAt: res.editedAt };
    setMessages((prev) => {
      const page = prev[res.conversationId];
      return page ? { ...prev, [res.conversationId]: { ...page, items: patchItem(page.items, res.messageId, patch) } } : prev;
    });
    setConversations((prev) => {
      const c = prev[res.conversationId];
      return c?.lastMessage?.id === res.messageId ? { ...prev, [res.conversationId]: { ...c, lastMessage: { ...c.lastMessage, ...patch } } } : prev;
    });
  });

  useSocketEvent('message:delete', (res) => {
    if (!res?.messageId) return;
    applyDelete(res);
  });

  useSocketEvent('message:reaction', (res) => {
    if (!res?.messageId) return;
    setMessages((prev) => {
      const page = prev[res.conversationId];
      return page ? { ...prev, [res.conversationId]: { ...page, items: patchItem(page.items, res.messageId, { reactions: res.reactions }) } } : prev;
    });
  });

  useSocketEvent('conversation:updated', upsertConversation);
  useSocketEvent('conversation:removed', ({ conversationId }) => conversationId && removeConversation(conversationId));

  // Typing indicators expire automatically so a lost "stop" event never sticks
  useEffect(() => {
    const t = setInterval(() => {
      setTyping((prev) => {
        let changed = false;
        const next = {};
        for (const [conversationId, map] of Object.entries(prev)) {
          const kept = {};
          for (const [userId, v] of Object.entries(map)) {
            if (Date.now() - v.at < 6000) kept[userId] = v;
            else changed = true;
          }
          if (Object.keys(kept).length) next[conversationId] = kept;
        }
        return changed ? next : prev;
      });
    }, 2000);
    return () => clearInterval(t);
  }, []);

  useSocketEvent('typing:start', ({ conversationId, userId, name, kind }) => {
    if (userId === user?.id) return;
    setTyping((prev) => ({ ...prev, [conversationId]: { ...(prev[conversationId] || {}), [userId]: { name, kind, at: Date.now() } } }));
  });
  useSocketEvent('typing:stop', ({ conversationId, userId }) => {
    setTyping((prev) => {
      const map = prev[conversationId];
      if (!map || !map[userId]) return prev;
      const next = { ...map };
      delete next[userId];
      return { ...prev, [conversationId]: next };
    });
  });

  // Presence: flip the online flag / last seen on every matching participant
  useSocketEvent('user:online', ({ userId }) => {
    setConversations((prev) => {
      let changed = false;
      const next = {};
      for (const [id, c] of Object.entries(prev)) {
        if (c.participants?.some((p) => p.id === userId)) {
          changed = true;
          next[id] = { ...c, participants: c.participants.map((p) => (p.id === userId ? { ...p, isOnline: true } : p)) };
        } else next[id] = c;
      }
      return changed ? next : prev;
    });
  });
  useSocketEvent('user:offline', ({ userId, lastSeen }) => {
    setConversations((prev) => {
      let changed = false;
      const next = {};
      for (const [id, c] of Object.entries(prev)) {
        if (c.participants?.some((p) => p.id === userId)) {
          changed = true;
          next[id] = { ...c, participants: c.participants.map((p) => (p.id === userId ? { ...p, isOnline: false, lastSeen: lastSeen || p.lastSeen } : p)) };
        } else next[id] = c;
      }
      return changed ? next : prev;
    });
  });

  // Mark the open conversation as read when the tab regains focus
  useEffect(() => {
    const onVisible = () => {
      const id = activeRef.current;
      if (document.visibilityState === 'visible' && id) markRead(id);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [markRead]);

  const sorted = useCallback(
    ({ archived = false } = {}) =>
      Object.values(conversations)
        .filter((c) => (archived ? c.archived : !c.archived))
        .sort((a, b) => {
          if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
          if (a.pinned && b.pinned) return new Date(b.pinnedAt || b.lastMessageAt || 0) - new Date(a.pinnedAt || a.lastMessageAt || 0);
          return new Date(b.lastMessageAt || b.createdAt || 0) - new Date(a.lastMessageAt || a.createdAt || 0);
        }),
    [conversations]
  );

  const value = useMemo(
    () => ({
      connected,
      activeId,
      infoOpen,
      setInfoOpen,
      conversations,
      messages,
      typing,
      jump,
      loaded,
      sorted,
      loadOlder,
      fetchPage,
      openChat,
      closeChat,
      fetchConversation,
      removeConversation,
      upsertConversation,
      startPrivateChat,
      clearJump,
      sendText,
      sendMedia,
      sendTyping,
      editMessage,
      deleteMessage,
      react,
      toggleStar,
      forward,
      jumpTo,
      markRead,
      chatAction,
      discardFailed,
    }),
    [
      connected,
      activeId,
      infoOpen,
      conversations,
      messages,
      typing,
      jump,
      loaded,
      sorted,
      loadOlder,
      fetchPage,
      openChat,
      closeChat,
      fetchConversation,
      removeConversation,
      upsertConversation,
      startPrivateChat,
      clearJump,
      sendText,
      sendMedia,
      sendTyping,
      editMessage,
      deleteMessage,
      react,
      toggleStar,
      forward,
      jumpTo,
      markRead,
      chatAction,
      discardFailed,
    ]
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useChatState = () => useContext(ChatContext);
// eslint-disable-next-line react-refresh/only-export-components
export const useChatActions = () => useContext(ChatContext);
// eslint-disable-next-line react-refresh/only-export-components
export const useSortedConversations = (opts) => useContext(ChatContext).sorted(opts);
