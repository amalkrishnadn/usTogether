import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';

import { AuthProvider } from './context/AuthContext';
import { WorkspaceProvider } from './context/WorkspaceContext';
import { ProtectedRoute, PublicOnlyRoute } from './components/ProtectedRoute';
import { PageLoadingSkeleton } from './components/LoadingSkeleton';
import ErrorBoundary from './components/ErrorBoundary';
import DashboardLayout from './layouts/DashboardLayout';

const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const WorkspaceSetup = lazy(() => import('./pages/WorkspaceSetup'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Tasks = lazy(() => import('./pages/Tasks'));
const Calendar = lazy(() => import('./pages/Calendar'));
const Goals = lazy(() => import('./pages/Goals'));
const Habits = lazy(() => import('./pages/Habits'));
const OurSpace = lazy(() => import('./pages/OurSpace'));
const Activity = lazy(() => import('./pages/Activity'));
const Profile = lazy(() => import('./pages/Profile'));
const Settings = lazy(() => import('./pages/Settings'));

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <WorkspaceProvider>
            <Toaster
              position="top-right"
              toastOptions={{
                duration: 3500,
                style: {
                  background: '#FFFFFF',
                  color: '#34342F',
                  border: '1px solid #E9E2D7',
                  borderRadius: '14px',
                  fontSize: '14px',
                  boxShadow: '0 6px 24px rgba(52, 52, 47, 0.08)',
                },
              }}
            />

            <Suspense fallback={<PageLoadingSkeleton />}>
              <Routes>
                {/* Public authentication routes */}
                <Route element={<PublicOnlyRoute />}>
                  <Route path="/login" element={<Login />} />
                  <Route path="/register" element={<Register />} />
                </Route>

                {/* Authenticated user without workspace */}
                <Route element={<ProtectedRoute requireWorkspace={false} />}>
                  <Route path="/workspace-setup" element={<WorkspaceSetup />} />
                </Route>

                {/* Authenticated workspace routes */}
                <Route element={<ProtectedRoute requireWorkspace />}>
                  <Route element={<DashboardLayout />}>
                    <Route path="/dashboard" element={<Dashboard />} />
                    <Route path="/tasks" element={<Tasks />} />
                    <Route path="/calendar" element={<Calendar />} />
                    <Route path="/goals" element={<Goals />} />
                    <Route path="/habits" element={<Habits />} />
                    <Route path="/our-space" element={<OurSpace />} />
                    <Route path="/activity" element={<Activity />} />
                    <Route path="/profile" element={<Profile />} />
                    <Route path="/settings" element={<Settings />} />
                  </Route>
                </Route>

                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Routes>
            </Suspense>
          </WorkspaceProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
