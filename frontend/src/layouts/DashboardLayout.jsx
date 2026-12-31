import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';
import Header from '../components/Header';
import NewYearWelcome from '../components/NewYearWelcome';

const ROUTE_TITLES = {
  '/dashboard': 'Dashboard',
  '/tasks': 'Tasks',
  '/calendar': 'Calendar',
  '/goals': 'Goals',
  '/habits': 'Habits',
  '/our-space': 'Our Space',
  '/activity': 'Activity',
  '/profile': 'Profile',
  '/settings': 'Settings',
  '/together': 'Together',
  '/finance': 'Budget & Savings',
  '/shopping': 'Shopping List',
  '/recap': 'Weekly Recap',
};

export default function DashboardLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  const pageTitle = ROUTE_TITLES[location.pathname] || 'UsTogether';

  return (
    <div className="flex min-h-screen bg-linen text-ink">
      {/* Desktop sidebar */}
      <div className="hidden lg:block lg:shrink-0">
        <div className="sticky top-0 h-screen">
          <Sidebar />
        </div>
      </div>

      {/* Mobile drawer */}
      <Navbar
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
      />

      {/* Content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          title={pageTitle}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-6xl space-y-5">
            <NewYearWelcome compact={location.pathname !== '/dashboard'} />
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
