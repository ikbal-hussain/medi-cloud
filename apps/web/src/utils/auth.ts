import type { SessionDto } from '@medi-cloud/shared';
import { User, Tenant } from '../types';
import { authAPI } from './api';

type Session = { user: User; tenant: Tenant };

const toSession = (data: SessionDto): Session => ({
  user: {
    id: data.user.id,
    tenantId: data.user.tenantId,
    email: data.user.email,
    name: data.user.name,
    role: data.user.role,
    createdAt: new Date().toISOString(),
  },
  tenant: {
    id: data.tenant.id,
    name: data.tenant.name,
    createdAt: data.tenant.createdAt,
  },
});

// Throws ApiError (401 for wrong credentials) or a network error, so the form can say which.
// The API sets the session cookie; there's nothing for the app to store.
export const login = async (email: string, password: string): Promise<Session> =>
  toSession(await authAPI.login(email, password));

/** Ends the session on the server. Resolves even if the server can't be reached: the app shows the login either way. */
export const logout = async () => {
  try {
    await authAPI.logout();
  } catch {
    // Offline: the cookie stays until it expires, but this browser shows the login page now.
  }
};

let inFlight: Promise<Session | null> | undefined;

/**
 * The logged-in session, or null when nobody is logged in on this browser.
 * Throws when the server can't be reached or can't answer (network error, 5xx): the session may still be
 * valid, so the app should offer a retry rather than show the logged-out page.
 */
export const getCurrentAuth = (): Promise<Session | null> => {
  // Callers at the same moment share one request (React runs the startup check twice in development).
  inFlight ??= authAPI
    .getSession()
    .then((session) => (session ? toSession(session) : null))
    .finally(() => (inFlight = undefined));
  return inFlight;
};

// Throws ApiError (e.g. 409 'Email already registered') or a network error. Registering also logs the admin in.
export const registerHospital = async (
  hospitalName: string,
  adminEmail: string,
  adminName: string,
  password: string,
): Promise<void> => {
  await authAPI.register(hospitalName, adminEmail, adminName, password);
};
