import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { AuthProvider, useAuth } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import ShuttlePage from './pages/ShuttlePage';
import WarehouseMapPage from './pages/WarehouseMapPage';
import type { UserRole } from './types/warehouse';

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-600">
        Verifying session...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <Layout>{children}</Layout>;
}

function RequireRole({ roles, children }: { roles: UserRole[]; children: ReactNode }) {
  const { user } = useAuth();
  if (!user || !roles.includes(user.role)) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-rose-900">
        <h2 className="text-base font-semibold">Access Restricted</h2>
        <p className="mt-1 text-sm">Your current role does not have permission to view this page.</p>
      </div>
    );
  }
  return <>{children}</>;
}

function PlaceholderPage({ title }: { title: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="text-lg font-semibold text-slate-900">{title}</h1>
      <p className="mt-1 text-sm text-slate-600">Module loading in next milestone.</p>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <RequireAuth>
                <WarehouseMapPage />
              </RequireAuth>
            }
          />
          <Route
            path="/shuttle"
            element={
              <RequireAuth>
                <ShuttlePage />
              </RequireAuth>
            }
          />
          <Route
            path="/auditor"
            element={
              <RequireAuth>
                <RequireRole roles={['AUDITOR', 'ADMIN']}>
                  <PlaceholderPage title="Auditor Dashboard" />
                </RequireRole>
              </RequireAuth>
            }
          />
          <Route
            path="/users"
            element={
              <RequireAuth>
                <RequireRole roles={['ADMIN']}>
                  <PlaceholderPage title="User Management" />
                </RequireRole>
              </RequireAuth>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
