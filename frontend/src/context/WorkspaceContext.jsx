import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { WorkspaceAPI } from '../services/WorkspaceAPI';
import { useNotifications } from '../hooks/useNotifications';
import { useAuth } from '../hooks/useAuth';
import { useSocket } from '../hooks/useSocket';

export const WorkspaceContext = createContext(null);

export function WorkspaceProvider({ children }) {
  const { user, initialWorkspace, refreshUser } = useAuth();
  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(false);
  const socket = useSocket(workspace?._id);
  const notificationState = useNotifications(user, socket);

  useEffect(() => {
    if (!user) {
      setWorkspace(null);
      return;
    }
    if (initialWorkspace) {
      setWorkspace(initialWorkspace);
    }
  }, [user, initialWorkspace]);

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

  useEffect(() => {
    if (!socket || !user?.workspaceId) return;
    const sync = () => refreshWorkspace();
    socket.on('workspace:changed', sync);
    socket.on('connect', sync);
    return () => { socket.off('workspace:changed', sync); socket.off('connect', sync); };
  }, [socket, user?.workspaceId, refreshWorkspace]);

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
        ...notificationState,
        refreshWorkspace,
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
