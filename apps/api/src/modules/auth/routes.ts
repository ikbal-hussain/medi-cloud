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

/** Starts a fresh session and sets its cookie. A session the browser already had is ended, never reused. */
async function logIn(req: Request, res: Response, userId: string) {
  await endCookieSession(req);
  await deleteExpiredSessions();
  const { token } = await createSession(userId);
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

    await logIn(req, res, user.id);
    res.status(201).json(toSessionDto(user, tenant));
  });

  router.post('/login', limitAttempts, async (req, res) => {
    const input = loginSchema.parse(req.body);
    const found = await prisma.user.findUnique({ where: { email: input.email }, include: { tenant: true } });
    if (!(await verifyPassword(input.password, found?.passwordHash)) || !found) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid credentials');
    }
    const { tenant, ...user } = found;
    await logIn(req, res, user.id);
    res.json(toSessionDto(user, tenant));
  });

  // Ends this browser's session. Always succeeds, so logging out twice (or with no session) isn't an error.
  router.post('/logout', optionalAuthenticate, async (req, res) => {
    if (req.auth) await endSession(req.auth.sessionId);
    clearSessionCookie(req, res);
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
