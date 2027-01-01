import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useLocation } from 'react-router-dom';
import { NotificationAPI } from '../services/NotificationAPI';
import { EMPTY_NOTIFICATION_STATE, normalizeNotifications, withNotification, withoutUnread, visitedSection, isSelfNotification, notificationSection } from '../utils/notificationUtils';

export function useNotifications(user, socket) {
  const scope = user?._id && user?.workspaceId ? user._id + ':' + user.workspaceId : null;
  const location = useLocation();
  const section = visitedSection(location.pathname);
  const sectionRef = useRef(section);
  sectionRef.current = section;
  const scopeRef = useRef(scope);
  scopeRef.current = scope;
  const [state, setState] = useState({ scope: null, ...EMPTY_NOTIFICATION_STATE });
  const seen = useRef(new Set());
  const activeRead = useRef(null);
  const refreshTimer = useRef(null);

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
    // Even a connected polling socket can miss an event; reconcile with the database.
    const fallback = setInterval(() => {
      if (document.visibilityState === 'visible') scheduleRefresh();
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
      if (scopeRef.current !== scope || !item?._id || seen.current.has(item._id) || isSelfNotification(item, user?._id)) return;
      if (String(item.workspaceId?._id || item.workspaceId) !== String(user.workspaceId) || String(item.recipient?._id || item.recipient) !== String(user._id)) return;
      seen.current.add(item._id);
      setState(prev => ({ scope, ...withNotification(prev.scope === scope ? prev : EMPTY_NOTIFICATION_STATE, item) }));
      // Reconcile all counts with the durable server record (including >50 unread).
      scheduleRefresh();
      // Mobile gets one grouped native alert instead of a burst of foreground toasts.
      const mobile = window.matchMedia('(pointer: coarse), (max-width: 767px)').matches;
      if (!mobile && document.visibilityState === 'visible' && sectionRef.current !== notificationSection(item)) {
        toast(item.message, { icon: '🔔', id: 'partner-notification' });
      }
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
  }, [socket, scope, scheduleRefresh, user?._id, user?.workspaceId]);

  // Visiting an active section clears its unread group server-side, including
  // notifications that arrive while the section is open. Hidden tabs do not read.
  const activeCount = state.scope === scope && section ? state.unreadBySection[section] || 0 : 0;
  useEffect(() => {
    if (!scope || !section || !activeCount) return;
    let cancelled = false;
    let timer;
    const visit = async () => {
      if (cancelled || scopeRef.current !== scope || sectionRef.current !== section || document.visibilityState !== 'visible') return;
      try {
        await NotificationAPI.markSectionRead(section);
        if (!cancelled) scheduleRefresh();
      } catch {
        if (!cancelled) timer = setTimeout(visit, 5000);
      }
    };
    // A short debounce coalesces bursts and avoids repeated writes during navigation.
    timer = setTimeout(visit, 100);
    const focus = () => { clearTimeout(timer); timer = setTimeout(visit, 100); };
    document.addEventListener('visibilitychange', focus);
    return () => { cancelled = true; clearTimeout(timer); document.removeEventListener('visibilitychange', focus); };
  }, [scope, section, activeCount, state.notifications, scheduleRefresh]);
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
