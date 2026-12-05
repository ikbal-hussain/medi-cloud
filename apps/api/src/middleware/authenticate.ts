import type { Request, RequestHandler, Response } from 'express';
import { PERMISSIONS, type Permission, type Role } from '@medi-cloud/shared';
import type { Tenant, User } from '../generated/prisma/client';
import { AppError } from '../lib/errors';
import { clearSessionCookie, findSession } from '../lib/sessions';

export interface AuthContext {
  user: User;
  tenant: Tenant;
  /** The session this request came with: kept when the user changes their own password, ended on logout. */
  sessionId: string;
}

declare module 'express-serve-static-core' {
  interface Request {
    auth?: AuthContext;
  }
}

/**
 * Loads the logged-in user and their hospital from the session cookie into `req.auth`, if there is a live session.
 * A dead cookie (unknown, revoked or expired) is cleared, so the browser stops sending it.
 * Returns why there's no session, for `authenticate` to report. A database failure propagates (503/500), so a client
 * never mistakes an outage for being logged out.
 */
async function loadSession(req: Request, res: Response) {
  const found = await findSession(req);
  if (found.status === 'active') {
    const { user, id: sessionId } = found.session;
    const { tenant, ...rest } = user;
    req.auth = { user: rest, tenant, sessionId };
    return found.status;
  }
  if (found.status !== 'none') clearSessionCookie(req, res);
  return found.status;
}

/** Requires a live session (401 otherwise). */
export const authenticate: RequestHandler = async (req, res, next) => {
  const status = await loadSession(req, res);
  if (status === 'none') throw new AppError(401, 'NO_SESSION', 'Not logged in');
  if (status === 'invalid') throw new AppError(401, 'INVALID_SESSION', 'Your session has ended. Log in again');
  if (status === 'expired') throw new AppError(401, 'SESSION_EXPIRED', 'Your session has expired. Log in again');
  next();
};

/** Loads the session if there is one, and carries on either way. */
export const optionalAuthenticate: RequestHandler = async (req, res, next) => {
  await loadSession(req, res);
  next();
};

/** The logged-in user. Only valid on routes behind `authenticate`. */
export function getAuth(req: Request): AuthContext {
  if (!req.auth) throw new Error('getAuth() used on a route without authenticate');
  return req.auth;
}

/** Allows only the given roles (403 otherwise). Prefer requirePermission, so access rules live in one place. */
export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!roles.includes(getAuth(req).user.role)) throw new AppError(403, 'FORBIDDEN', 'Insufficient permissions');
    next();
  };

/** Only roles with `permission` (see PERMISSIONS in @medi-cloud/shared) get past; everyone else gets a 403. */
export const requirePermission = (permission: Permission): RequestHandler => requireRole(...PERMISSIONS[permission]);
