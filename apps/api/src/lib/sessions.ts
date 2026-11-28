import { createHash, randomBytes } from 'node:crypto';
import { parse as parseCookies } from 'cookie';
import type { CookieOptions, Request, Response } from 'express';
import { env } from '../config/env';
import { Prisma, type Session, type Tenant, type User } from '../generated/prisma/client';
import { AppError } from './errors';
import { prisma } from './prisma';

// Logins are server-side sessions. The browser keeps a random token in an HttpOnly cookie, which page scripts can't
// read, so a script injected into the page can't steal it. The database keeps only the token's SHA-256.
// A session ends after SESSION_IDLE_TIMEOUT without requests, or SESSION_MAX_AGE after login, whichever is first;
// each request moves the idle deadline forward. Deleting the row ends it at once (logout, password change).

/** Over HTTPS the name carries the __Host- prefix: the browser then accepts the cookie only if it is Secure, has
 *  Path=/ and no Domain, so a sibling subdomain or a plain-HTTP response can't plant or overwrite it. */
export const SECURE_COOKIE = '__Host-medi_session';
/** Plain-HTTP setups (local development, Docker on localhost), where a Secure cookie wouldn't be kept by every browser. */
export const PLAIN_COOKIE = 'medi_session';

/** Renew (write lastSeenAt) at most this often, so a burst of requests doesn't mean a burst of writes. */
export const RENEW_INTERVAL_MS = 60_000;

export type SessionWithUser = Session & { user: User & { tenant: Tenant } };

const hashToken = (token: string) => createHash('sha256').update(token).digest('base64url');

/** When a session with this start and last activity ends: idle deadline or absolute lifetime, whichever is first. */
export const expiryOf = (createdAt: Date, lastSeenAt: Date) =>
  new Date(Math.min(lastSeenAt.getTime() + env.SESSION_IDLE_TIMEOUT, createdAt.getTime() + env.SESSION_MAX_AGE));

/** Starts a session for the user. The token goes to the browser once and is never stored. */
export async function createSession(userId: string): Promise<{ token: string; session: Session }> {
  const token = randomBytes(32).toString('base64url');
  const now = new Date();
  try {
    const session = await prisma.session.create({
      data: { userId, tokenHash: hashToken(token), createdAt: now, lastSeenAt: now, expiresAt: expiryOf(now, now) },
    });
    return { token, session };
  } catch (err) {
    // The account was deleted after its password was checked, e.g. by a demo data reset, which recreates the demo
    // users under new ids. Logging in again works; a 409 "other records refer to this one" would only confuse.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') {
      throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Your account changed while logging in. Try again');
    }
    throw err;
  }
}

export type SessionLookup =
  { status: 'none' } | { status: 'invalid' } | { status: 'expired' } | { status: 'active'; session: SessionWithUser };

/** The session the request's cookie names, renewing it if it's in use. An expired one is deleted on the spot. */
export async function findSession(req: Request): Promise<SessionLookup> {
  const token = readSessionToken(req);
  if (!token) return { status: 'none' };

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { include: { tenant: true } } },
  });
  if (!session) return { status: 'invalid' };

  const now = new Date();
  if (session.expiresAt <= now) {
    await prisma.session.deleteMany({ where: { id: session.id } });
    return { status: 'expired' };
  }
  if (now.getTime() - session.lastSeenAt.getTime() >= RENEW_INTERVAL_MS) {
    const expiresAt = expiryOf(session.createdAt, now);
    // Conditional, so concurrent requests renew once; a session deleted meanwhile (logout) isn't brought back.
    await prisma.session.updateMany({
      where: { id: session.id, lastSeenAt: session.lastSeenAt },
      data: { lastSeenAt: now, expiresAt },
    });
    Object.assign(session, { lastSeenAt: now, expiresAt });
  }
  return { status: 'active', session };
}

export const endSession = (sessionId: string) => prisma.session.deleteMany({ where: { id: sessionId } });

/** Ends the session the request's cookie names, if any (a new login replaces it rather than leaving it behind). */
export async function endCookieSession(req: Request) {
  const token = readSessionToken(req);
  if (token) await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
}

/** Ends every session of a user, except the one making the request (when it's theirs). */
export const endOtherSessions = (userId: string, keepSessionId?: string) =>
  prisma.session.deleteMany({ where: { userId, ...(keepSessionId && { id: { not: keepSessionId } }) } });

/** Housekeeping: expired sessions are useless; drop them (called on login, which is rare enough to be cheap). */
export const deleteExpiredSessions = () => prisma.session.deleteMany({ where: { expiresAt: { lte: new Date() } } });

// Cookie handling. `req.secure` is true over HTTPS, including behind a trusted proxy that says so (TRUST_PROXY).

const cookieName = (req: Request) => (req.secure ? SECURE_COOKIE : PLAIN_COOKIE);

const cookieOptions = (req: Request): CookieOptions => ({
  httpOnly: true,
  secure: req.secure,
  // The app and the API share one site (the web host proxies /api), so the cookie never needs to travel
  // cross-site. Strict keeps it off every request another site starts, which blocks cross-site request forgery.
  sameSite: 'strict',
  path: '/',
});

export function readSessionToken(req: Request): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  const value = parseCookies(header)[cookieName(req)];
  return value || undefined;
}

export function setSessionCookie(req: Request, res: Response, token: string) {
  res.cookie(cookieName(req), token, { ...cookieOptions(req), maxAge: env.SESSION_MAX_AGE });
}

export function clearSessionCookie(req: Request, res: Response) {
  res.clearCookie(cookieName(req), cookieOptions(req));
}
