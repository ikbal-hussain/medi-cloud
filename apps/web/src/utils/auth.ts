import type { SessionDto } from '@medi-cloud/shared';
import { User, Tenant } from '../types';
import { ApiError, authAPI } from './api';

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

/**
 * Logged in only if the browser kept the session cookie: the API's own answer to login proves nothing when cookies
 * are blocked for the site. Ask again, and say what's wrong if nobody is logged in.
 */
async function confirmSession(): Promise<Session> {
  const session = await authAPI.getSession();
  if (!session) {
    throw new ApiError("Your browser didn't keep the login. Allow cookies for this site, then try again.", 0);
  }
  return toSession(session);
}

// Throws ApiError (401 for wrong credentials) or a network error, so the form can say which.
// The API sets the session cookie; there's nothing for the app to store.
export const login = async (email: string, password: string): Promise<Session> => {
  await authAPI.login(email, password);
  return confirmSession();
};

/**
 * Ends the session. Resolves once the server confirms nobody is logged in on this browser; throws otherwise (server
 * unreachable, or the session still alive). The app must not show the login page while the cookie still works: on a
 * shared computer, the next person would reload into this account.
 */
export const logout = async () => {
  await authAPI.logout().catch(() => undefined); // the check below has the final say
  if (await authAPI.getSession()) throw new Error('Still logged in');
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
  await confirmSession();
};
