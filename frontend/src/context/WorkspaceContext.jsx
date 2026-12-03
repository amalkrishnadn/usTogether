import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { WorkspaceAPI } from '../services/WorkspaceAPI';
import { NotificationAPI } from '../services/NotificationAPI';
import { useAuth } from '../hooks/useAuth';
import { useSocket } from '../hooks/useSocket';

export const WorkspaceContext = createContext(null);

export function WorkspaceProvider({ children }) {
  const { user, initialWorkspace, refreshUser } = useAuth();
  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const socket = useSocket(workspace?._id);

  useEffect(() => {
    if (!user) {
      setWorkspace(null);
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    if (initialWorkspace) {
      setWorkspace(initialWorkspace);
    }
  }, [user, initialWorkspace]);

  const refreshNotifications = useCallback(async () => {
    if (!user?.workspaceId) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    try {
      const data = await NotificationAPI.getNotifications();
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // ignore background notification fetch failure
    }
  }, [user?.workspaceId]);

  useEffect(() => {
    refreshNotifications();
  }, [refreshNotifications]);

  useEffect(() => {
    if (!socket) return undefined;

    const handleNewNotification = (notification) => {
      setNotifications((prev) => [notification, ...prev].slice(0, 50));
      setUnreadCount((c) => c + 1);
      toast(notification.message, { icon: '🔔' });

      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'granted'
      ) {
        try {
          new window.Notification(notification.title, {
            body: notification.message,
          });
        } catch {
          // ignore if browser blocks Notification constructor
        }
      }
    };

    socket.on('notification:new', handleNewNotification);
    return () => {
      socket.off('notification:new', handleNewNotification);
    };
  }, [socket]);

  const markNotificationRead = async (id) => {
    await NotificationAPI.markAsRead(id);
    setNotifications((prev) =>
      prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
  };

  const markAllNotificationsRead = async () => {
    await NotificationAPI.markAllAsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  };

  const deleteNotification = async (id) => {
    const target = notifications.find((n) => n._id === id);
    await NotificationAPI.deleteNotification(id);
    setNotifications((prev) => prev.filter((n) => n._id !== id));
    if (target && !target.isRead) {
      setUnreadCount((c) => Math.max(0, c - 1));
    }
  };

  const refreshWorkspace = useCallback(async () => {
    if (!user?.workspaceId) {
      setWorkspace(null);
      return null;
    }
    setLoading(true);
    try {
      const data = await WorkspaceAPI.getWorkspace();
      setWorkspace(data.workspace);
      return data.workspace;
    } catch {
      return null;
    } finally {
      setLoading(false);
    }
  }, [user?.workspaceId]);

  const createWorkspace = async (payload) => {
    const data = await WorkspaceAPI.createWorkspace(payload);
    setWorkspace(data.workspace);
    await refreshUser();
    return data;
  };

  const joinWorkspace = async (inviteCode) => {
    const data = await WorkspaceAPI.joinWorkspace(inviteCode);
    setWorkspace(data.workspace);
    await refreshUser();
    return data;
  };

  const updateWorkspace = async (payload) => {
    const data = await WorkspaceAPI.updateWorkspace(payload);
    setWorkspace(data.workspace);
    return data;
  };

  const generateInvite = async () => {
    const data = await WorkspaceAPI.generateInvite();
    setWorkspace(data.workspace);
    return data;
  };

  const partner = useMemo(() => {
    if (!workspace?.members || !user) return null;
    return workspace.members.find((member) => member._id !== user._id) || null;
  }, [workspace?.members, user]);

  return (
    <WorkspaceContext.Provider
      value={{
        workspace,
        partner,
        socket,
        loading,
        notifications,
        unreadCount,
        refreshWorkspace,
        refreshNotifications,
        markNotificationRead,
        markAllNotificationsRead,
        deleteNotification,
        createWorkspace,
        joinWorkspace,
        updateWorkspace,
        generateInvite,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export const useWorkspace = () => {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error('useWorkspace must be used within a WorkspaceProvider');
  }
  return context;
};
