import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { NotificationAPI } from '../services/NotificationAPI';
import { EMPTY_NOTIFICATION_STATE, normalizeNotifications, withNotification, withoutUnread } from '../utils/notificationUtils';

export function useNotifications(user, socket) {
  const scope = user?._id && user?.workspaceId ? user._id + ':' + user.workspaceId : null;
  const scopeRef = useRef(scope);
  scopeRef.current = scope;
  const [state, setState] = useState({ scope: null, ...EMPTY_NOTIFICATION_STATE });
  const seen = useRef(new Set());
  const activeRead = useRef(null);
  const refreshTimer = useRef(null);
  const socketRef = useRef(socket);
  socketRef.current = socket;

  const refreshNotifications = useCallback(async function refresh() {
    if (!scope || scopeRef.current !== scope) return;
    if (activeRead.current?.scope === scope) {
      // One trailing refresh handles a change arriving while a read is active.
      activeRead.current.dirty = true;
      return;
    }
    const read = { scope, dirty: false };
    activeRead.current = read;
    try {
      const data = normalizeNotifications(await NotificationAPI.getNotifications());
      if (activeRead.current !== read || scopeRef.current !== scope || read.dirty) return;
      data.notifications.forEach(n => seen.current.add(n._id));
      setState({ scope, ...data });
    } catch {
      // Poll/focus/reconnect will retry. Do not clear otherwise-valid counts.
    } finally {
      if (activeRead.current === read) {
        activeRead.current = null;
        if (read.dirty && scopeRef.current === scope) refresh();
      }
    }
  }, [scope]);

  const scheduleRefresh = useCallback(() => {
    if (activeRead.current?.scope === scope) {
      activeRead.current.dirty = true;
      return;
    }
    clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(refreshNotifications, 150);
  }, [scope, refreshNotifications]);

  useEffect(() => {
    seen.current = new Set();
    setState({ scope, ...EMPTY_NOTIFICATION_STATE });
    activeRead.current = null;
    if (!scope) return;
    refreshNotifications();
    const onFocus = () => { if (document.visibilityState === 'visible') scheduleRefresh(); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    let lastDay = new Date().toDateString();
    const fallback = setInterval(() => {
      const day = new Date().toDateString();
      if (document.visibilityState === 'visible' && (day !== lastDay || !socketRef.current?.connected)) scheduleRefresh();
      if (document.visibilityState === 'visible') lastDay = day;
    }, 60000);
    return () => {
      clearTimeout(refreshTimer.current);
      activeRead.current = null;
      clearInterval(fallback);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [scope, refreshNotifications, scheduleRefresh]);

  useEffect(() => {
    if (!socket || !scope) return;
    const onNew = (item) => {
      if (scopeRef.current !== scope || !item?._id || seen.current.has(item._id)) return;
      seen.current.add(item._id);
      setState(prev => ({ scope, ...withNotification(prev.scope === scope ? prev : EMPTY_NOTIFICATION_STATE, item) }));
      // Reconcile all counts with the durable server record (including >50 unread).
      scheduleRefresh();
      toast(item.message, { icon: '🔔' });
      // Native alerts are delivered only through opt-in Web Push (generic lock-screen text).
    };
    socket.on('notification:new', onNew);
    socket.on('notification:changed', scheduleRefresh);
    socket.on('connect', scheduleRefresh);
    if (socket.connected) scheduleRefresh();
    return () => {
      socket.off('notification:new', onNew);
      socket.off('notification:changed', scheduleRefresh);
      socket.off('connect', scheduleRefresh);
    };
  }, [socket, scope, scheduleRefresh]);

  const applyReadChange = (fn) => {
    if (scopeRef.current !== scope) return;
    setState(prev => prev.scope === scope ? { scope, ...fn(prev) } : prev);
    scheduleRefresh();
  };
  const markNotificationRead = async (id) => {
    await NotificationAPI.markAsRead(id);
    applyReadChange(prev => withoutUnread(prev, id));
  };
  const markAllNotificationsRead = async () => {
    await NotificationAPI.markAllAsRead();
    applyReadChange(prev => ({ ...prev, notifications: prev.notifications.map(n => ({ ...n, isRead: true })), unreadCount: 0, unreadBySection: {} }));
  };
  const deleteNotification = async (id) => {
    await NotificationAPI.deleteNotification(id);
    applyReadChange(prev => withoutUnread(prev, id, true));
  };
  return {
    ...(state.scope === scope ? state : EMPTY_NOTIFICATION_STATE),
    refreshNotifications, markNotificationRead, markAllNotificationsRead, deleteNotification,
  };
}
