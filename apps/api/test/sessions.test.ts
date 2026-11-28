import { createHmac, randomUUID } from 'node:crypto';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { Prisma } from '../src/generated/prisma/client';
import { verifyNetlifySignature } from '../src/lib/client-ip';
import { logger } from '../src/lib/logger';
import { prisma } from '../src/lib/prisma';
import { createSession, RENEW_INTERVAL_MS } from '../src/lib/sessions';
import { api, as, hospital, PASSWORD, patientInput } from './helpers';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Logs in through the API, like a browser: the agent keeps the cookie. */
async function browserAs(email: string, app = createApp()) {
  const browser = request.agent(app);
  const res = await browser.post('/api/auth/login').send({ email, password: PASSWORD });
  expect(res.status).toBe(200);
  return { browser, setCookie: res.headers['set-cookie']![0]! };
}

const cookieValue = (setCookie: string) => setCookie.split(';')[0]!.split('=')[1]!;

describe('session cookie', () => {
  it('is HttpOnly and SameSite=Strict, lasts the absolute lifetime, and replaces the token in the body', async () => {
    const city = await hospital('City');
    const { setCookie } = await browserAs(city.doctor.email);
    expect(setCookie).toMatch(
      /^medi_session=[\w-]{43}; Max-Age=604800; Path=\/; Expires=.+; HttpOnly; SameSite=Strict$/,
    );
    expect(setCookie).not.toMatch(/Secure/);
  });

  it('over HTTPS is Secure and __Host- prefixed, and the plain-HTTP name is then ignored', async () => {
    const city = await hospital('City');
    const https = request.agent(createApp({ trustProxy: 1 }));
    const res = await https
      .post('/api/auth/login')
      .set('X-Forwarded-Proto', 'https')
      .send({ email: city.doctor.email, password: PASSWORD });
    const setCookie = res.headers['set-cookie']![0]!;
    expect(setCookie).toMatch(
      /^__Host-medi_session=[\w-]{43}; Max-Age=604800; Path=\/; .*HttpOnly; Secure; SameSite=Strict$/,
    );

    const token = cookieValue(setCookie);
    const app = createApp({ trustProxy: 1 });
    const asHttps = (cookie: string) =>
      request(app).get('/api/auth/me').set('X-Forwarded-Proto', 'https').set('Cookie', cookie);
    expect((await asHttps(`__Host-medi_session=${token}`)).status).toBe(200);
    expect((await asHttps(`medi_session=${token}`)).body.code).toBe('NO_SESSION');
  });

  it('holds a random token whose hash alone is stored', async () => {
    const city = await hospital('City');
    const { setCookie } = await browserAs(city.doctor.email);
    const token = cookieValue(setCookie);
    const [stored] = await prisma.session.findMany({ where: { userId: city.doctor.id } });
    expect(stored!.tokenHash).not.toBe(token);
    expect(JSON.stringify(stored)).not.toContain(token);
  });
});

describe('session lifecycle', () => {
  it('answers GET /auth/session with null (200) when nobody is logged in, and the session when someone is', async () => {
    const anonymous = await api().get('/api/auth/session');
    expect(anonymous.status).toBe(200);
    expect(anonymous.body).toBeNull();

    const city = await hospital('City');
    const { browser } = await browserAs(city.admin.email);
    const res = await browser.get('/api/auth/session');
    expect(res.body.user.id).toBe(city.admin.id);
    expect(res.body.tenant.id).toBe(city.tenant.id);
  });

  it('logs out on the server: the old cookie stops working even if a copy was kept', async () => {
    const city = await hospital('City');
    const { browser, setCookie } = await browserAs(city.doctor.email);
    const copy = setCookie.split(';')[0]!;

    const out = await browser.post('/api/auth/logout');
    expect(out.status).toBe(204);
    expect(out.headers['set-cookie']![0]).toMatch(/^medi_session=; Path=\/; Expires=Thu, 01 Jan 1970/);
    expect((await api().get('/api/auth/me').set('Cookie', copy)).body.code).toBe('INVALID_SESSION');
    expect(await prisma.session.count()).toBe(0);

    // Logging out again, or with no session at all, is fine.
    expect((await browser.post('/api/auth/logout')).status).toBe(204);
    expect((await api().post('/api/auth/logout')).status).toBe(204);
  });

  it('clears the cookie on logout even when the database is down, so the browser forgets the session', async () => {
    const city = await hospital('City');
    const cookie = await as(city.doctor.id);
    const down = new Prisma.PrismaClientInitializationError("Can't reach database server", '7');
    const spy = vi.spyOn(prisma.session, 'deleteMany').mockRejectedValueOnce(down);
    const res = await api().post('/api/auth/logout').set(cookie);
    spy.mockRestore();
    expect(res.status).toBe(503);
    expect(res.headers['set-cookie']![0]).toMatch(/^medi_session=; .*Expires=Thu, 01 Jan 1970/);
  });

  it('does not let a login checked against the old password outlive a password change', async () => {
    const city = await hospital('City');
    // The admin resets the doctor's password while the doctor's login (old password already checked) is creating
    // its session: the change's clean-up has run, so the login must notice by itself.
    const create = prisma.session.create.bind(prisma.session);
    const spy = vi.spyOn(prisma.session, 'create').mockImplementationOnce((async (
      args: Parameters<typeof create>[0],
    ) => {
      await prisma.user.update({ where: { id: city.doctor.id }, data: { passwordHash: 'changed-meanwhile' } });
      return create(args);
    }) as never);
    const res = await api().post('/api/auth/login').send({ email: city.doctor.email, password: PASSWORD });
    spy.mockRestore();
    expect(res.status).toBe(401);
    expect(res.headers['set-cookie']).toBeUndefined();
    expect(await prisma.session.count()).toBe(0);
  });

  it('answers "try again" (503), not a confusing conflict, when the account vanished mid-login (demo reset)', async () => {
    await expect(createSession(randomUUID())).rejects.toMatchObject({ status: 503, code: 'SERVICE_UNAVAILABLE' });
  });

  it('starts a new session on every login and ends the one the browser had', async () => {
    const city = await hospital('City');
    const { browser, setCookie: first } = await browserAs(city.doctor.email);
    const again = await browser.post('/api/auth/login').send({ email: city.doctor.email, password: PASSWORD });
    expect(cookieValue(again.headers['set-cookie']![0]!)).not.toBe(cookieValue(first));
    expect(await prisma.session.count({ where: { userId: city.doctor.id } })).toBe(1);
  });

  it('expires after the idle timeout: 401 SESSION_EXPIRED, the row is deleted and the cookie cleared', async () => {
    const city = await hospital('City');
    const cookie = await as(city.doctor.id);
    await prisma.session.updateMany({
      data: { lastSeenAt: new Date(Date.now() - 13 * HOUR), expiresAt: new Date(Date.now() - HOUR) },
    });
    const res = await api().get('/api/patients').set(cookie);
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'Your session has expired. Log in again', code: 'SESSION_EXPIRED' });
    expect(res.headers['set-cookie']![0]).toMatch(/^medi_session=; .*Expires=Thu, 01 Jan 1970/);
    expect(await prisma.session.count()).toBe(0);
  });

  it('renews while in use, at most once a minute', async () => {
    const city = await hospital('City');
    const cookie = await as(city.doctor.id);
    const [session] = await prisma.session.findMany();

    // Used within the last minute: no write.
    await api().get('/api/auth/me').set(cookie);
    expect((await prisma.session.findUniqueOrThrow({ where: { id: session!.id } })).lastSeenAt).toEqual(
      session!.lastSeenAt,
    );

    // Idle for two minutes, one hour left: a request moves the deadline back to a full idle timeout from now.
    const twoMinutesAgo = new Date(Date.now() - 2 * RENEW_INTERVAL_MS);
    await prisma.session.update({
      where: { id: session!.id },
      data: { lastSeenAt: twoMinutesAgo, expiresAt: new Date(Date.now() + HOUR) },
    });
    const before = Date.now();
    expect((await api().get('/api/auth/me').set(cookie)).status).toBe(200);
    const renewed = await prisma.session.findUniqueOrThrow({ where: { id: session!.id } });
    expect(renewed.lastSeenAt.getTime()).toBeGreaterThanOrEqual(before);
    expect(renewed.expiresAt.getTime()).toBeGreaterThanOrEqual(before + 12 * HOUR);
  });

  it('never renews past the absolute lifetime, however active', async () => {
    const city = await hospital('City');
    const cookie = await as(city.doctor.id);
    const createdAt = new Date(Date.now() - 7 * DAY + 5 * 60_000); // 5 minutes of lifetime left
    await prisma.session.updateMany({
      data: {
        createdAt,
        lastSeenAt: new Date(Date.now() - 2 * RENEW_INTERVAL_MS),
        expiresAt: new Date(Date.now() + HOUR),
      },
    });
    await api().get('/api/auth/me').set(cookie);
    const [renewed] = await prisma.session.findMany();
    expect(renewed!.expiresAt.getTime()).toBe(createdAt.getTime() + 7 * DAY);
  });

  it('a new password logs the account out everywhere else', async () => {
    const city = await hospital('City');
    // The doctor is logged in on two devices; the admin resets the doctor's password.
    const phone = await as(city.doctor.id);
    const laptop = await as(city.doctor.id);
    const admin = await as(city.admin.id);
    await api().put(`/api/users/${city.doctor.id}`).set(admin).send({ password: 'brand-new-pass-1' });
    for (const device of [phone, laptop]) expect((await api().get('/api/auth/me').set(device)).status).toBe(401);

    // Changing your own password keeps the session you did it from and ends the others.
    const here = await as(city.admin.id);
    await api().put(`/api/users/${city.admin.id}`).set(here).send({ password: 'brand-new-pass-2' });
    expect((await api().get('/api/auth/me').set(here)).status).toBe(200);
    expect((await api().get('/api/auth/me').set(admin)).status).toBe(401);

    // Other edits don't log anyone out.
    await api().put(`/api/users/${city.admin.id}`).set(here).send({ name: 'Renamed' });
    expect((await api().get('/api/auth/me').set(here)).status).toBe(200);
  });
});

describe('cross-site requests', () => {
  it('refuses changes started by a site the API does not know, including logins', async () => {
    const city = await hospital('City');
    const cookie = await as(city.receptionist.id);
    const evil = 'https://evil.example';

    const create = await api().post('/api/patients').set(cookie).set('Origin', evil).send(patientInput());
    expect(create.status).toBe(403);
    expect(create.body).toEqual({ error: "Requests from this site aren't allowed", code: 'FORBIDDEN' });
    expect(await prisma.patient.count()).toBe(0);

    const login = await api()
      .post('/api/auth/login')
      .set('Origin', evil)
      .send({ email: city.doctor.email, password: PASSWORD });
    expect(login.status).toBe(403);
    expect(login.headers['set-cookie']).toBeUndefined();

    // Reads aren't blocked here (CORS keeps another site from reading the answer).
    expect((await api().get('/api/patients').set(cookie).set('Origin', evil)).status).toBe(200);
  });

  it('allows changes from the API itself, the configured sites, and clients that send no Origin', async () => {
    const city = await hospital('City');
    const cookie = await as(city.receptionist.id);
    const post = () => api().post('/api/patients').set(cookie);
    expect((await post().set('Host', 'api.test').set('Origin', 'http://api.test').send(patientInput())).status).toBe(
      201,
    );
    // Behind a proxy that ends HTTPS without TRUST_PROXY, the API sees http but the browser says https: same site.
    expect((await post().set('Host', 'api.test').set('Origin', 'https://api.test').send(patientInput())).status).toBe(
      201,
    );
    expect((await post().set('Origin', 'null').send(patientInput())).status).toBe(403);
    expect((await post().set('Origin', 'https://medi-cloud-app.netlify.app').send(patientInput())).status).toBe(201);
    expect(
      (await post().set('Origin', 'https://deploy-preview-42--medi-cloud-app.netlify.app').send(patientInput())).status,
    ).toBe(201);
    expect((await post().send(patientInput())).status).toBe(201);
  });

  it('tells browsers and proxies not to keep copies of responses', async () => {
    const city = await hospital('City');
    const res = await api()
      .get('/api/patients')
      .set(await as(city.doctor.id));
    expect(res.headers['cache-control']).toBe('no-store');
  });
});

describe('visitor IP behind the Netlify proxy', () => {
  const secret = 'n'.repeat(64);
  const sign = (claims: object, key = secret) => {
    const part = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const body = `${part({ alg: 'HS256', typ: 'JWT' })}.${part(claims)}`;
    return `${body}.${createHmac('sha256', key).update(body).digest('base64url')}`;
  };
  const valid = () => sign({ iss: 'netlify', exp: Math.floor(Date.now() / 1000) + 300, site_url: 'https://x' });

  it('checks the signature, issuer and expiry of X-Nf-Sign', () => {
    const now = Date.now() / 1000;
    expect(verifyNetlifySignature(valid(), secret)).toBe(true);
    expect(verifyNetlifySignature(sign({ iss: 'netlify', exp: now + 300 }, 'x'.repeat(64)), secret)).toBe(false);
    expect(verifyNetlifySignature(sign({ iss: 'netlify', exp: now - 1 }), secret)).toBe(false);
    expect(verifyNetlifySignature(sign({ iss: 'someone-else', exp: now + 300 }), secret)).toBe(false);
    expect(verifyNetlifySignature(sign({ iss: 'netlify' }), secret)).toBe(false);
    const [header, payload] = valid().split('.');
    expect(verifyNetlifySignature(`${header}.${payload}.`, secret)).toBe(false);
    expect(verifyNetlifySignature('not-a-token', secret)).toBe(false);
  });

  it('gives each visitor their own sign-in limit when Netlify vouches for the address', async () => {
    const app = createApp({ authRateLimit: 2, trustProxy: 0, netlifyProxySecret: secret });
    const body = { email: 'nobody@x.test', password: 'whatever' };
    const attempt = (ip: string, signature: string) =>
      request(app).post('/api/auth/login').set('X-Nf-Client-Connection-Ip', ip).set('X-Nf-Sign', signature).send(body);

    for (const ip of ['1.1.1.1', '2.2.2.2', '3.3.3.3']) expect((await attempt(ip, valid())).status).toBe(401);

    // Without a valid signature the header is anyone's to fake, so it's ignored: all share one limit.
    const forged = sign({ iss: 'netlify', exp: Math.floor(Date.now() / 1000) + 300 }, 'x'.repeat(64));
    const unsigned = createApp({ authRateLimit: 2, trustProxy: 0, netlifyProxySecret: secret });
    const fake = (ip: string) =>
      request(unsigned)
        .post('/api/auth/login')
        .set('X-Nf-Client-Connection-Ip', ip)
        .set('X-Nf-Sign', forged)
        .send(body);
    expect((await fake('4.4.4.4')).status).toBe(401);
    expect((await fake('5.5.5.5')).status).toBe(401);
    expect((await fake('6.6.6.6')).status).toBe(429);
  });

  it('logs a warning when Netlify signed a request the API cannot verify (mismatched or missing secret)', async () => {
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => undefined);
    const forged = sign({ iss: 'netlify', exp: Math.floor(Date.now() / 1000) + 300 }, 'x'.repeat(64));
    await request(createApp({ netlifyProxySecret: secret, authRateLimit: 5 }))
      .post('/api/auth/login')
      .set('X-Nf-Sign', forged)
      .send({ email: 'nobody@x.test', password: 'whatever' });
    const [fields, message] = warn.mock.calls.at(-1) ?? [];
    warn.mockRestore();
    expect(fields).toEqual({ reason: 'X-Nf-Sign did not verify' });
    expect(message).toMatch(/visitors share one rate limit/);
  });
});
