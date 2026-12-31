import { createContext, useCallback, useEffect, useState } from 'react';
import { AuthAPI } from '../services/AuthAPI';
import { disablePushForCurrentDevice } from '../utils/webPush';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initialWorkspace, setInitialWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState(false);

  const refreshUser = useCallback(async () => {
    setSessionError(false);
    try {
      const data = await AuthAPI.getMe();
      if (!data?.success || !data.user) throw new Error('Invalid session response');
      setUser(data.user || null);
      setInitialWorkspace(data.workspace || null);
      return data;
    } catch (error) {
      if (error?.response?.status === 401) {
        // A signed-out session must not keep another member's local subscription.
        void disablePushForCurrentDevice({ removeServer: false });
        setUser(null);
        setInitialWorkspace(null);
      } else {
        setSessionError(true);
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const retrySession = () => { setLoading(true); return refreshUser(); };

  const login = async (credentials) => {
    await disablePushForCurrentDevice({ removeServer: false });
    const data = await AuthAPI.login(credentials);
    setUser(data.user);
    setInitialWorkspace(data.workspace || null);
    return data;
  };

  const register = async (payload) => {
    await disablePushForCurrentDevice({ removeServer: false });
    const data = await AuthAPI.register(payload);
    setUser(data.user);
    setInitialWorkspace(data.workspace || null);
    return data;
  };

  const logout = async () => {
    await disablePushForCurrentDevice();
    await AuthAPI.logout();
    setUser(null);
    setInitialWorkspace(null);
  };

  const updateUser = (updatedUser) => {
    setUser(updatedUser);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        initialWorkspace,
        loading,
        sessionError,
        retrySession,
        login,
        register,
        logout,
        refreshUser,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
