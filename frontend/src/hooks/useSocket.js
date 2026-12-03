import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';

export const useSocket = (workspaceId) => {
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    if (!workspaceId) {
      setSocket(null);
      return undefined;
    }

    const client = io('/', {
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
