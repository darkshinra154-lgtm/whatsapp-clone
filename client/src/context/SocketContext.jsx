import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { createSocket } from '../services/socket';
import { useAuth } from './AuthContext';
import { userApi } from '../services/api';

const SocketContext = createContext({ socket: null, connected: false });

export function SocketProvider({ children }) {
  const { user, setUser } = useAuth();
  const userId = user?.id;
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!userId) return undefined;
    const s = createSocket();
    const onConnect = () => setConnected(true);
    const onDisconnect = async (reason) => {
      setConnected(false);
      // The server closed the connection (password changed, logout from all devices…) → check the session
      if (reason === 'io server disconnect') {
        try {
          await userApi.me();
          s.connect();
        } catch {
          setUser(null);
        }
      }
    };
    const onError = (err) => {
      if (err.message === 'unauthorized') {
        userApi.me().catch(() => setUser(null));
      }
    };
    s.on('connect', onConnect);
    s.on('disconnect', onDisconnect);
    s.on('connect_error', onError);
    s.connect();
    setSocket(s);
    return () => {
      s.off('connect', onConnect);
      s.off('disconnect', onDisconnect);
      s.off('connect_error', onError);
      s.disconnect();
      setSocket(null);
      setConnected(false);
    };
  }, [userId, setUser]);

  const value = useMemo(() => ({ socket, connected }), [socket, connected]);
  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useSocket = () => useContext(SocketContext);

/** Subscribe to a socket event for the lifetime of a component (listeners are cleaned up). */
// eslint-disable-next-line react-refresh/only-export-components
export function useSocketEvent(event, handler) {
  const { socket } = useSocket();
  useEffect(() => {
    if (!socket) return undefined;
    socket.on(event, handler);
    return () => socket.off(event, handler);
  }, [socket, event, handler]);
}
