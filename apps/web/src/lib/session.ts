import { createContext, useContext } from 'react';
import type { SessionDto } from '@medi-cloud/shared';

// The logged-in session for the signed-in part of the app. App.tsx works out who is logged in, and
// components/SessionProvider.tsx provides it.

export interface SessionContextValue {
  session: SessionDto;
  logout: () => Promise<void>;
  /** A super admin's chosen hospital (undefined = all hospitals). Everyone else is always in their own. */
  hospitalId: string | undefined;
  setHospitalId: (id: string | undefined) => void;
}

export const SessionContext = createContext<SessionContextValue | null>(null);

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession() used outside SessionProvider');
  return value;
}

/**
 * Where the current page reads and writes. `scope` narrows lists (a super admin's chosen hospital, or all);
 * `tenantId` is the hospital new records go to, undefined while a super admin is looking at all hospitals.
 */
export function useHospitalScope() {
  const { session, hospitalId } = useSession();
  const isSuper = session.user.role === 'SUPER_ADMIN';
  return {
    isSuper,
    tenantId: hospitalId,
    scope: isSuper && hospitalId ? { tenantId: hospitalId } : {},
    /** Extra fields for a create request: only a super admin names the hospital. */
    createFields: isSuper && hospitalId ? { tenantId: hospitalId } : {},
  };
}
