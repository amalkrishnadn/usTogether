import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';

import { AuthProvider } from './context/AuthContext';
import { WorkspaceProvider } from './context/WorkspaceContext';
import { ProtectedRoute, PublicOnlyRoute } from './components/ProtectedRoute';
import { PageLoadingSkeleton } from './components/LoadingSkeleton';
import ErrorBoundary from './components/ErrorBoundary';
const loadDashboardLayout = () => import('./layouts/DashboardLayout');
const DashboardLayout = lazy(loadDashboardLayout);

const loadLogin = () => import('./pages/Login');
const Login = lazy(loadLogin);
const loadRegister = () => import('./pages/Register');
const Register = lazy(loadRegister);
const loadWorkspaceSetup = () => import('./pages/WorkspaceSetup');
const WorkspaceSetup = lazy(loadWorkspaceSetup);
const loadDashboard = () => import('./pages/Dashboard');
const Dashboard = lazy(loadDashboard);
const loadTasks = () => import('./pages/Tasks');
const Tasks = lazy(loadTasks);
const loadCalendar = () => import('./pages/Calendar');
const Calendar = lazy(loadCalendar);
const loadGoals = () => import('./pages/Goals');
const Goals = lazy(loadGoals);
const loadHabits = () => import('./pages/Habits');
const Habits = lazy(loadHabits);
const loadOurSpace = () => import('./pages/OurSpace');
const OurSpace = lazy(loadOurSpace);
const loadActivity = () => import('./pages/Activity');
const Activity = lazy(loadActivity);
const loadProfile = () => import('./pages/Profile');
const Profile = lazy(loadProfile);
const loadSettings = () => import('./pages/Settings');
const Settings = lazy(loadSettings);
const loadTogether = () => import('./pages/Together');
const Together = lazy(loadTogether);
const loadFinance = () => import('./pages/Finance');
const Finance = lazy(loadFinance);
const loadShopping = () => import('./pages/Shopping');
const Shopping = lazy(loadShopping);
const loadRecap = () => import('./pages/Recap');
const Recap = lazy(loadRecap);

// Start only the likely route chunk while the session request is in flight.
if (typeof window !== 'undefined') {
  const route = window.location.pathname;
  const preload = {
    '/': loadDashboard, '/dashboard': loadDashboard, '/tasks': loadTasks,
    '/calendar': loadCalendar, '/goals': loadGoals, '/habits': loadHabits,
    '/our-space': loadOurSpace, '/activity': loadActivity, '/profile': loadProfile,
    '/settings': loadSettings, '/together': loadTogether, '/finance': loadFinance,
    '/shopping': loadShopping, '/recap': loadRecap, '/login': loadLogin, '/register': loadRegister,
    '/workspace-setup': loadWorkspaceSetup,
  };
  (preload[route] || loadDashboard)().catch(() => {});
  if (!['/login', '/register', '/workspace-setup'].includes(route)) {
    loadDashboardLayout().catch(() => {});
  }
}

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
                    <Route path="/together" element={<Together />} />
                    <Route path="/finance" element={<Finance />} />
                    <Route path="/shopping" element={<Shopping />} />
                    <Route path="/recap" element={<Recap />} />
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
