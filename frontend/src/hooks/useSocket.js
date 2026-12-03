import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';

const getSocketBaseUrl = () => {
  if (import.meta.env.VITE_SOCKET_URL) {
    return import.meta.env.VITE_SOCKET_URL;
  }
  const apiUrl = import.meta.env.VITE_API_URL || '';
  if (apiUrl.startsWith('http://') || apiUrl.startsWith('https://')) {
    return apiUrl.replace(/\/api\/?$/, '');
  }
  return '/';
};

export const useSocket = (workspaceId) => {
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    if (!workspaceId) {
      setSocket(null);
      return undefined;
    }

    const client = io(getSocketBaseUrl(), {
      withCredentials: true,
      transports: ['websocket', 'polling'],
    });

    client.on('connect', () => {
      client.emit('join-workspace', workspaceId);
    });

    setSocket(client);

    return () => {
      client.emit('leave-workspace', workspaceId);
      client.disconnect();
      setSocket(null);
    };
  }, [workspaceId]);

  return socket;
};
