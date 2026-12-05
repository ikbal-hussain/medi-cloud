import { useCallback, useMemo, useState, type ReactNode } from 'react';
import type { SessionDto } from '@medi-cloud/shared';
import { SessionContext } from '../lib/session';

const HOSPITAL_KEY = 'medi-hospital';

export default function SessionProvider({
  session,
  logout,
  children,
}: {
  session: SessionDto;
  logout: () => Promise<void>;
  children: ReactNode;
}) {
  const isSuper = session.user.role === 'SUPER_ADMIN';
  const [picked, setPicked] = useState<string | undefined>(
    () => (isSuper && localStorage.getItem(HOSPITAL_KEY)) || undefined,
  );
  const setHospitalId = useCallback((id: string | undefined) => {
    if (id) localStorage.setItem(HOSPITAL_KEY, id);
    else localStorage.removeItem(HOSPITAL_KEY);
    setPicked(id);
  }, []);

  const value = useMemo(
    () => ({ session, logout, hospitalId: isSuper ? picked : session.tenant.id, setHospitalId }),
    [session, logout, isSuper, picked, setHospitalId],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
