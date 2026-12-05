import { Suspense, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { Building2, FileText, Home, LogOut, Menu, Monitor, Moon, Sun, UserCog, Users, X } from 'lucide-react';
import { can, type Permission } from '@medi-cloud/shared/constants';
import BrandMark from './BrandMark';
import { Alert, IconButton, LoadingState, focusRing } from './ui';
import { useHospitals } from '../lib/queries';
import { useSession } from '../lib/session';
import { ROLE_LABELS } from '../lib/roles';
import { useTheme, type ThemeChoice } from '../lib/theme';

const NAV: Array<{ to: string; label: string; icon: typeof Home; permission?: Permission; end?: boolean }> = [
  { to: '/app', label: 'Dashboard', icon: Home, end: true },
  { to: '/app/patients', label: 'Patients', icon: Users, permission: 'patients.manage' },
  { to: '/app/prescriptions', label: 'Prescriptions', icon: FileText, permission: 'prescriptions.read' },
  { to: '/app/staff', label: 'Staff', icon: UserCog, permission: 'staff.manage' },
  { to: '/app/hospitals', label: 'Hospitals', icon: Building2, permission: 'hospitals.manage' },
];

const THEMES: Array<{ value: ThemeChoice; label: string; icon: typeof Sun }> = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'Device setting', icon: Monitor },
];

function ThemeSwitch() {
  const { choice, setChoice } = useTheme();
  const index = THEMES.findIndex((theme) => theme.value === choice);
  const current = THEMES[index]!;
  const next = THEMES[(index + 1) % THEMES.length]!;
  const Icon = current.icon;
  return (
    <IconButton label={`Theme: ${current.label}. Switch to ${next.label}`} onClick={() => setChoice(next.value)}>
      <Icon className="h-5 w-5" />
    </IconButton>
  );
}

/** A super admin works in one hospital at a time, or looks across all of them. */
function HospitalPicker() {
  const { hospitalId, setHospitalId } = useSession();
  const hospitals = useHospitals();
  return (
    <select
      aria-label="Hospital"
      value={hospitalId ?? ''}
      onChange={(event) => setHospitalId(event.target.value || undefined)}
      className={`max-w-[12rem] truncate rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 ${focusRing}`}
    >
      <option value="">All hospitals</option>
      {hospitals.data?.map((hospital) => (
        <option key={hospital.id} value={hospital.id}>
          {hospital.name}
        </option>
      ))}
    </select>
  );
}

export default function AppLayout() {
  const { session, logout } = useSession();
  const { user, tenant } = session;
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutFailed, setLogoutFailed] = useState(false);
  const location = useLocation();

  // Close the phone menu after moving to another page.
  useEffect(() => setMenuOpen(false), [location.pathname]);

  const items = NAV.filter((item) => !item.permission || can(user.role, item.permission));

  const handleLogout = async () => {
    setLogoutFailed(false);
    setLoggingOut(true);
    try {
      await logout();
    } catch {
      // Still logged in on this browser: say so rather than show the login page.
      setLogoutFailed(true);
    } finally {
      setLoggingOut(false);
    }
  };

  const nav = (
    <nav aria-label="Main" className="space-y-1 p-3">
      {items.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${focusRing} ${
              isActive
                ? 'bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`
          }
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
          {label}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <a
        href="#main"
        className="sr-only z-50 rounded bg-white px-3 py-2 focus:not-sr-only focus:fixed focus:left-2 focus:top-2"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex h-16 items-center gap-3 px-4">
          <IconButton
            label={menuOpen ? 'Close menu' : 'Open menu'}
            className="lg:hidden"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </IconButton>
          <BrandMark compact tone="adaptive" />
          <div className="ml-2 hidden min-w-0 border-l border-slate-200 pl-4 dark:border-slate-700 sm:block">
            {user.role === 'SUPER_ADMIN' ? (
              <HospitalPicker />
            ) : (
              <p className="truncate text-sm font-medium text-slate-700 dark:text-slate-200">{tenant.name}</p>
            )}
          </div>
          <div className="ml-auto flex items-center gap-1">
            <div className="mr-2 hidden text-right md:block">
              <p className="text-sm font-medium text-slate-900 dark:text-white">{user.name}</p>
              <p className="text-xs text-slate-500">{ROLE_LABELS[user.role]}</p>
            </div>
            <ThemeSwitch />
            <IconButton label="Logout" onClick={handleLogout} disabled={loggingOut}>
              <LogOut className="h-5 w-5" />
            </IconButton>
          </div>
        </div>
        {user.role === 'SUPER_ADMIN' && (
          <div className="border-t border-slate-200 px-4 py-2 dark:border-slate-800 sm:hidden">
            <HospitalPicker />
          </div>
        )}
      </header>

      <div className="flex">
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-60 shrink-0 border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:block">
          {nav}
        </aside>
        {menuOpen && (
          <div className="fixed inset-0 top-16 z-20 lg:hidden">
            <button
              aria-label="Close menu"
              tabIndex={-1}
              className="absolute inset-0 bg-slate-950/40"
              onClick={() => setMenuOpen(false)}
            />
            <aside className="relative h-full w-64 border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              {nav}
            </aside>
          </div>
        )}
        <main id="main" className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          {logoutFailed && (
            <div className="mb-4">
              <Alert>
                Couldn't log out: you're still logged in on this browser. Check your connection and try again.
              </Alert>
            </div>
          )}
          <Suspense fallback={<LoadingState />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
