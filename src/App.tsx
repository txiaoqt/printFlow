import React from 'react';
import { BrowserRouter as Router, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import { APP_NAME } from './constants';
import { AppProvider, useApp } from './store';
import { AdminDashboard } from './pages/AdminDashboard';
import { About } from './pages/About';
import { CreateOrder } from './pages/CreateOrder';
import { Dashboard } from './pages/Dashboard';
import { Faq } from './pages/Faq';
import { GuestEntry } from './pages/GuestEntry';
import { Landing } from './pages/Landing';
import { Login, Register } from './pages/Login';
import { OrderConfirmation } from './pages/OrderConfirmation';
import { OrderTracking } from './pages/OrderTracking';

const ProtectedRoute: React.FC<{ children: React.ReactNode; adminOnly?: boolean }> = ({
  children,
  adminOnly,
}) => {
  const { user, isAdmin, authLoading } = useApp();

  if (authLoading) {
    return (
      <div className="py-24 text-center">
        <p className="text-sm font-semibold text-slate-500">Loading your {APP_NAME} session...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (adminOnly && !isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};

const ScrollToTop = () => {
  const location = useLocation();

  React.useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const previousScrollRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';

    return () => {
      window.history.scrollRestoration = previousScrollRestoration;
    };
  }, []);

  React.useLayoutEffect(() => {
    if (typeof window === 'undefined' || location.hash) {
      return;
    }

    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [location.hash, location.key]);

  return null;
};

const AppRoutes = () => {
  return (
    <Layout>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/about" element={<About />} />
        <Route path="/faq" element={<Faq />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/guest" element={<GuestEntry />} />
        <Route path="/create-order" element={<CreateOrder />} />
        <Route path="/confirmation" element={<OrderConfirmation />} />
        <Route path="/track" element={<OrderTracking />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/*"
          element={
            <ProtectedRoute adminOnly>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
};

export default function App() {
  return (
    <AppProvider>
      <Router>
        <AppRoutes />
      </Router>
    </AppProvider>
  );
}
