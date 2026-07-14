import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuthStore } from '../store/auth.store';

const SocketCtx = createContext({ socket: null, isConnected: false });

export function SocketProvider({ children }) {
  const { accessToken } = useAuthStore();
  const socketRef = useRef(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (!accessToken) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      setIsConnected(false);
      return;
    }
    const url = import.meta.env.VITE_REALTIME_URL || 'http://localhost';
    socketRef.current = io(url, {
      auth: { token: accessToken },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 2000,
      reconnectionAttempts: 10,
    });
    socketRef.current.on('connect',    () => setIsConnected(true));
    socketRef.current.on('disconnect', () => setIsConnected(false));
    socketRef.current.on('error',      e  => console.warn('[Socket]', e));

    return () => { socketRef.current?.disconnect(); };
  }, [accessToken]);

  return (
    <SocketCtx.Provider value={{ socket: socketRef.current, isConnected }}>
      {children}
    </SocketCtx.Provider>
  );
}

export function useSocketStore() { return useContext(SocketCtx); }
