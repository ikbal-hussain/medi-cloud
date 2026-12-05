import { lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { can, type Permission } from '@medi-cloud/shared/constants';
import LandingPage from './components/LandingPage';
import { ErrorState, LoadingState } from './components/ui';
import SessionProvider from './components/SessionProvider';
import { useSession } from './lib/session';
import { SESSION_ENDED_EVENT } from './utils/api';
import { getCurrentAuth, logout as authLogout, type Session } from './utils/auth';

// The signed-in app loads as its own chunk, so visitors to the landing page don't download it.
const AppLayout = lazy(() => import('./components/AppLayout'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const PatientsPage = lazy(() => import('./pages/PatientsPage'));
const PatientDetailPage = lazy(() => import('./pages/PatientDetailPage'));
const PrescriptionsPage = lazy(() => import('./pages/PrescriptionsPage'));
const StaffPage = lazy(() => import('./pages/StaffPage'));
const HospitalsPage = lazy(() => import('./pages/HospitalsPage'));

/** A page only some roles may open: anyone else gets a message instead of a page of 403s. */
function Allowed({ permission, children }: { permission: Permission; children: ReactNode }) {
  const { session } = useSession();
  return can(session.user.role, permission) ? children : <ErrorState message="You don't have access to this page." />;
}

const fullScreen = (content: ReactNode) => (
  <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 dark:bg-slate-950">{content}</div>
);

export default function App() {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(true);
  // The server couldn't be reached to check a saved session: offer a retry instead of acting logged out.
  const [unreachable, setUnreachable] = useState(false);

  const checkAuth = useCallback(async () => {
    setChecking(true);
    setUnreachable(false);
    try {
      setSession(await getCurrentAuth());
    } catch {
      setSession(null);
      setUnreachable(true);
    } finally {
      setChecking(false);
    }
  }, []);

  const endSession = useCallback(() => {
    setSession(null);
    // Nothing from this account may show to whoever logs in next.
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    checkAuth();
    // Any API call that finds the session gone (expired, or ended from another device) sends us to the login page.
    window.addEventListener(SESSION_ENDED_EVENT, endSession);
    return () => window.removeEventListener(SESSION_ENDED_EVENT, endSession);
  }, [checkAuth, endSession]);

  /** Throws while this browser is still logged in (the layout says so); the login page shows only once it isn't. */
  const logout = useCallback(async () => {
    await authLogout();
    endSession();
  }, [endSession]);

  if (checking) return fullScreen(<LoadingState />);

  if (unreachable) {
    return fullScreen(
      <div className="text-center">
        <p className="font-medium text-slate-900 dark:text-white">Can't reach Medi Cloud right now</p>
        <p className="mt-1 text-slate-600 dark:text-slate-400">You may still be logged in. Try again in a moment.</p>
        <button
          onClick={checkAuth}
          className="mt-4 rounded-lg bg-primary-600 px-4 py-2 text-white transition-colors hover:bg-primary-700"
        >
          Try again
        </button>
      </div>,
    );
  }

  return (
    <Routes>
      <Route path="/" element={session ? <Navigate to="/app" replace /> : <LandingPage onAuthSuccess={checkAuth} />} />
      <Route
        path="/app"
        element={
          session ? (
            <SessionProvider session={session} logout={logout}>
              <Suspense fallback={fullScreen(<LoadingState />)}>
                <AppLayout />
              </Suspense>
            </SessionProvider>
          ) : (
            <Navigate to="/" replace />
          )
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="patients" element={<PatientsPage />} />
        <Route path="patients/:id" element={<PatientDetailPage />} />
        <Route
          path="prescriptions"
          element={
            <Allowed permission="prescriptions.read">
              <PrescriptionsPage />
            </Allowed>
          }
        />
        <Route
          path="staff"
          element={
            <Allowed permission="staff.manage">
              <StaffPage />
            </Allowed>
          }
        />
        <Route
          path="hospitals"
          element={
            <Allowed permission="hospitals.manage">
              <HospitalsPage />
            </Allowed>
          }
        />
        <Route path="*" element={<ErrorState message="There's no page here." />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
