import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { notificationApi } from '../services/api';
import { useSocket } from './SocketContext';
import { useAuth } from './AuthContext';
import { useUI } from './UIContext';
import { useChatActions, useChatState } from './ChatContext';
import { playMessageSound, unlockAudio } from '../utils/sound';
import { Avatar } from '../components/common/ui';

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const { socket } = useSocket();
  const { user } = useAuth();
  const ui = useUI();
  const { activeId } = useChatState();
  const chat = useChatActions();
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const activeRef = useRef(activeId);
  activeRef.current = activeId;
  const settings = user?.notificationSettings || {};
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await notificationApi.list();
      setItems(r.notifications);
      setUnreadCount(r.unreadCount);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.id) load().catch(() => {});
  }, [user?.id, load]);

  // Browsers block audio until the user interacts with the page once
  useEffect(() => {
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  const open = useCallback(
    (n) => {
      if (!n.isRead) {
        notificationApi.read(n.id).catch(() => {});
        setItems((list) => list.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
        setUnreadCount((c) => Math.max(0, c - 1));
      }
      if (n.conversationId) chat.openChat(n.conversationId);
    },
    [chat]
  );

  useEffect(() => {
    if (!socket) return undefined;
    const onNew = (n) => {
      setItems((list) => {
        const existed = list.find((x) => x.id === n.id);
        if (!existed || existed.isRead) setUnreadCount((c) => c + 1);
        return [n, ...list.filter((x) => x.id !== n.id)].slice(0, 100);
      });
      const viewing = n.conversationId && n.conversationId === activeRef.current && document.visibilityState === 'visible';
      if (viewing || n.type === 'call_incoming') {
        if (viewing) notificationApi.read(n.id).catch(() => {});
        return;
      }
      const s = settingsRef.current;
      if (s.sound !== false) playMessageSound();
      const title = n.conversationName || n.sender?.name || 'Chatly';
      if (document.visibilityState === 'hidden' && s.browser !== false && 'Notification' in window && Notification.permission === 'granted') {
        try {
          const bn = new Notification(title, { body: n.text, tag: n.conversationId || n.id, icon: '/favicon.svg' });
          bn.onclick = () => {
            window.focus();
            open(n);
            bn.close();
          };
        } catch {
          /* not supported on this device */
        }
      } else {
        ui.toast(n.text, { title, onClick: () => open(n), avatar: <Avatar name={n.sender?.name || title} size={32} /> });
      }
    };
    const onRead = ({ conversationId, all }) => {
      setItems((list) => {
        let changed = 0;
        const next = list.map((x) => {
          if (!x.isRead && (all || x.conversationId === conversationId)) {
            changed += 1;
            return { ...x, isRead: true };
          }
          return x;
        });
        if (all) setUnreadCount(0);
        else if (changed) setUnreadCount((c) => Math.max(0, c - changed));
        return next;
      });
    };
    socket.on('notification:new', onNew);
    socket.on('notification:read', onRead);
    return () => {
      socket.off('notification:new', onNew);
      socket.off('notification:read', onRead);
    };
  }, [socket, ui, open]);

  // Unread messages in the browser tab title
  const { conversations } = useChatState();
  useEffect(() => {
    const unreadChats = Object.values(conversations).filter((c) => c.unreadCount > 0 && !c.muted).length;
    document.title = unreadChats ? `(${unreadChats}) Chatly` : 'Chatly';
  }, [conversations]);

  const value = useMemo(
    () => ({
      items,
      unreadCount,
      loading,
      load,
      open,
      markAllRead: async () => {
        await notificationApi.readAll();
        setItems((l) => l.map((x) => ({ ...x, isRead: true })));
        setUnreadCount(0);
      },
      remove: async (id) => {
        await notificationApi.remove(id);
        setItems((l) => {
          const n = l.find((x) => x.id === id);
          if (n && !n.isRead) setUnreadCount((c) => Math.max(0, c - 1));
          return l.filter((x) => x.id !== id);
        });
      },
      clear: async () => {
        await notificationApi.clear();
        setItems([]);
        setUnreadCount(0);
      },
      requestBrowserPermission: async () => {
        if (!('Notification' in window)) return 'unsupported';
        return Notification.requestPermission();
      },
    }),
    [items, unreadCount, loading, load, open]
  );

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useNotifications = () => useContext(NotificationContext);
