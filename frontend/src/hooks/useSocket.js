import { useEffect, useState } from 'react';

const getSocketBaseUrl = () => {
  const apiUrl = import.meta.env.VITE_API_URL || '/api';
  // Relative API means the login cookie belongs to the frontend origin.
  // Keep live updates on that same origin even if an older deployment
  // still defines VITE_SOCKET_URL pointing directly at Render.
  if (import.meta.env.PROD && !/^https?:\/\//.test(apiUrl)) return '/';
  if (import.meta.env.VITE_SOCKET_URL) return import.meta.env.VITE_SOCKET_URL;
  if (/^https?:\/\//.test(apiUrl)) return apiUrl.replace(/\/api\/?$/, '');
  return '/';
};

export const useSocket = (workspaceId) => {
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    if (!workspaceId) {
      setSocket(null);
      return undefined;
    }
    let disposed = false;
    let client;
    const base = getSocketBaseUrl();
    // Vercel's external HTTP rewrite preserves first-party cookies, but
    // cannot upgrade WebSockets. Engine.IO polling supports the same events.
    const proxied = import.meta.env.PROD && base === '/';
    import('socket.io-client').then(({ io }) => {
      if (disposed) return;
      client = io(base, {
        withCredentials: true,
        transports: proxied ? ['polling'] : ['websocket', 'polling'],
        upgrade: !proxied,
        addTrailingSlash: !proxied,
        autoConnect: false,
      });
      client.on('connect', () => client.emit('join-workspace', workspaceId));
      setSocket(client);
      client.connect();
    }).catch(() => { /* Tasks can still refresh over authenticated HTTP. */ });
    return () => {
      disposed = true;
      if (client) {
        client.emit('leave-workspace', workspaceId);
        client.disconnect();
      }
      setSocket(null);
    };
  }, [workspaceId]);

  return socket;
};
