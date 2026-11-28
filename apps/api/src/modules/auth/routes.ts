import { Router, type Request, type RequestHandler, type Response } from 'express';
import { loginSchema, registerSchema, type SessionDto } from '@medi-cloud/shared';
import type { Tenant, User } from '../../generated/prisma/client';
import { toSessionUser, toTenantDto } from '../../lib/dto';
import { AppError, emailTaken } from '../../lib/errors';
import { hashPassword, verifyPassword } from '../../lib/password';
import { prisma } from '../../lib/prisma';
import {
  clearSessionCookie,
  createSession,
  deleteExpiredSessions,
  endCookieSession,
  endSession,
  setSessionCookie,
} from '../../lib/sessions';
import { authenticate, getAuth, optionalAuthenticate } from '../../middleware/authenticate';

const toSessionDto = (user: User, tenant: Tenant): SessionDto => ({
  user: toSessionUser(user),
  tenant: toTenantDto(tenant),
});

/**
 * Starts a fresh session and sets its cookie. A session the browser already had is ended, never reused.
 * `checkedHash` is the password hash the login was checked against. If the password changed meanwhile, the change's
 * clean-up may already have run, so the new session is ended here instead: a login with the old password can't
 * outlive a reset. (A change after this check ends the session itself.)
 */
async function logIn(req: Request, res: Response, userId: string, checkedHash: string) {
  await endCookieSession(req);
  await deleteExpiredSessions();
  const { token, session } = await createSession(userId);
  const current = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  if (current?.passwordHash !== checkedHash) {
    await endSession(session.id);
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid credentials');
  }
  setSessionCookie(req, res, token);
}

/** `limitAttempts` throttles credential guessing on login and register. */
export function authRoutes(limitAttempts: RequestHandler): Router {
  const router = Router();

  // A new hospital and its first admin, created together: a failure leaves neither behind.
  router.post('/register', limitAttempts, async (req, res) => {
    const input = registerSchema.parse(req.body);
    const taken = await prisma.user.findUnique({ where: { email: input.adminEmail }, select: { id: true } });
    if (taken) throw emailTaken();

    const passwordHash = await hashPassword(input.password);
    const { tenant, ...user } = await prisma.user.create({
      data: {
        email: input.adminEmail,
        name: input.adminName,
        passwordHash,
        role: 'HOSPITAL_ADMIN',
        tenant: { create: { name: input.hospitalName } },
      },
      include: { tenant: true },
    });

    await logIn(req, res, user.id, passwordHash);
    res.status(201).json(toSessionDto(user, tenant));
  });

  router.post('/login', limitAttempts, async (req, res) => {
    const input = loginSchema.parse(req.body);
    const found = await prisma.user.findUnique({ where: { email: input.email }, include: { tenant: true } });
    if (!(await verifyPassword(input.password, found?.passwordHash)) || !found) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid credentials');
    }
    const { tenant, ...user } = found;
    await logIn(req, res, user.id, user.passwordHash);
    res.json(toSessionDto(user, tenant));
  });

  // Ends this browser's session; logging out twice (or with no session) isn't an error. The cookie is cleared first,
  // so even if the database can't be reached (503), the browser forgets the session and a shared computer is safe.
  router.post('/logout', async (req, res) => {
    clearSessionCookie(req, res);
    await endCookieSession(req);
    res.status(204).end();
  });

  // Who is logged in on this browser, or null. Unlike /me, "nobody" is a normal answer here (200, not 401), so the
  // web app can ask on every page load without filling the console with errors.
  router.get('/session', optionalAuthenticate, (req, res) => {
    res.json(req.auth ? toSessionDto(req.auth.user, req.auth.tenant) : null);
  });

  router.get('/me', authenticate, (req, res) => {
    const { user, tenant } = getAuth(req);
    res.json(toSessionDto(user, tenant));
  });

  return router;
}
