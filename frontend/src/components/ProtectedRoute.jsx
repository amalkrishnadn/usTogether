import { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { PageLoadingSkeleton } from './LoadingSkeleton';
import NewYearWelcome from './NewYearWelcome';

function SessionLoading({ failed, retry }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 3000);
    return () => clearTimeout(timer);
  }, []);
  if (!slow && !failed) return <PageLoadingSkeleton />;
  return (
    <main className="min-h-screen flex items-center justify-center bg-linen p-6">
      <div className="w-full max-w-sm space-y-4">
        <NewYearWelcome compact />
        <div className="card-base p-8 text-center" role="status">
          <h2 className="font-serif text-2xl text-ink">{failed ? 'Could not connect' : 'Connecting to UsTogether'}</h2>
          <p className="text-sm text-muted mt-3">
            {failed ? 'Your workspace is safe. Check your connection and try again.' : 'The server may be waking up. This can take a little longer after inactivity.'}
          </p>
          {failed && <button className="btn-primary mt-5" onClick={retry}>Try again</button>}
        </div>
      </div>
    </main>
  );
}

export function ProtectedRoute({ requireWorkspace = true }) {
  const { user, loading, sessionError, retrySession } = useAuth();
  const location = useLocation();

  if (loading || (sessionError && !user)) {
    return <SessionLoading failed={sessionError && !loading} retry={retrySession} />;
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
  const { user, loading, sessionError, retrySession } = useAuth();

  if (loading || (sessionError && !user)) {
    return <SessionLoading failed={sessionError && !loading} retry={retrySession} />;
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
