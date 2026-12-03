import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { PageLoadingSkeleton } from './LoadingSkeleton';

export function ProtectedRoute({ requireWorkspace = true }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <PageLoadingSkeleton />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (requireWorkspace && !user.workspaceId) {
    return <Navigate to="/workspace-setup" replace />;
  }

  if (!requireWorkspace && user.workspaceId && location.pathname === '/workspace-setup') {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}

export function PublicOnlyRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return <PageLoadingSkeleton />;
  }

  if (user) {
    return (
      <Navigate
        to={user.workspaceId ? '/dashboard' : '/workspace-setup'}
        replace
      />
    );
  }

  return <Outlet />;
}
