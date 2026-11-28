import cors from 'cors';
import express, { type Request, type RequestHandler, type Router } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import type { ApiErrorBody } from '@medi-cloud/shared';
import { env, isDeployed } from './config/env';
import { clientIpReader } from './lib/client-ip';
import { logger } from './lib/logger';
import { errorHandler, notFoundHandler } from './middleware/error-handler';
import { authRoutes } from './modules/auth/routes';
import { docsRoutes } from './modules/docs/routes';
import { healthRoutes } from './modules/health/routes';
import { patientsRoutes } from './modules/patients/routes';
import { prescriptionsRoutes } from './modules/prescriptions/routes';
import { tenantsRoutes } from './modules/tenants/routes';
import { usersRoutes } from './modules/users/routes';

export interface AppOptions {
  /** Overrides AUTH_RATE_LIMIT (tests). */
  authRateLimit?: number;
  /** Overrides CORS_ORIGINS (tests). */
  corsOrigins?: string[];
  /** Overrides TRUST_PROXY (tests). */
  trustProxy?: number;
  /** Overrides API_DOCS (tests). */
  apiDocs?: boolean;
  /** Overrides NETLIFY_PROXY_SECRET (tests). */
  netlifyProxySecret?: string;
}

/** Every API router and where it is mounted. A test checks that the API docs list exactly these routes. */
export function apiRouters(limitAttempts: RequestHandler): [path: string, router: Router][] {
  return [
    ['/api/health', healthRoutes],
    ['/api/auth', authRoutes(limitAttempts)],
    ['/api/users', usersRoutes],
    ['/api/tenants', tenantsRoutes],
    ['/api/patients', patientsRoutes],
    ['/api/prescriptions', prescriptionsRoutes],
  ];
}

/**
 * Browser origins allowed to call the API. Each pattern may use `*` for part of one host label, e.g.
 * https://deploy-preview-*--medi-cloud-app.netlify.app. Locally, any http://localhost port is allowed too.
 */
export function originAllowed(patterns: string[], allowLocalhost: boolean) {
  const escape = (s: string) => s.replace(/[.+?^${}()|[\]\\/]/g, '\\$&');
  const regexes = patterns.map((p) => new RegExp(`^${p.split('*').map(escape).join('[a-z0-9-]*')}$`, 'i'));
  return (origin: string) =>
    regexes.some((r) => r.test(origin)) ||
    (allowLocalhost && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));
}

export function createApp(options: AppOptions = {}) {
  const app = express();
  app.disable('x-powered-by');
  // Only behind a known proxy may X-Forwarded-For give the client IP; otherwise a client could fake it to dodge rate limits.
  const hops = options.trustProxy ?? env.TRUST_PROXY;
  app.set('trust proxy', hops > 0 ? hops : false);

  // First, so every request gets a log line, even one that fails body parsing.
  // One line per request: method, URL, status and timing. No headers or bodies (patient data, tokens).
  app.use(
    pinoHttp({
      logger,
      autoLogging: { ignore: (req) => req.url?.startsWith('/api/health') ?? false },
      serializers: {
        req: (req: { id: unknown; method: string; url: string }) => ({ id: req.id, method: req.method, url: req.url }),
        res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
      },
    }),
  );

  const allowed = originAllowed(options.corsOrigins ?? env.corsOrigins, !isDeployed);
  app.use(helmet());
  // No credentials: a page on another origin can't make the browser send the session cookie, even where CORS
  // allows it to call the API. The web app itself is same-origin (its host proxies /api).
  app.use(cors({ origin: (origin, done) => done(null, !origin || allowed(origin)) }));

  // Responses carry patient records and session state: no browser, proxy or CDN may keep a copy.
  app.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  // Cross-site request forgery: browsers say which page started a request (Origin). A change (anything but a
  // read) started by a page the API doesn't know is refused, before it can use the session cookie or log someone
  // into an account of the attacker's choosing. Requests without Origin (curl, server-to-server) carry no
  // browser cookies to abuse. The SameSite=Strict cookie already blocks most of this; this is the second lock.
  // Same host as the API itself. The scheme isn't compared: behind a proxy that ends HTTPS, req.protocol says http
  // unless TRUST_PROXY is set, while the browser says https. A page on another site can't send this Host.
  const sameOrigin = (req: Request, origin: string) => {
    try {
      return new URL(origin).host === req.get('host');
    } catch {
      return false; // "null" and other opaque origins
    }
  };
  app.use((req, res, next) => {
    const origin = req.get('origin');
    const changes = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
    if (changes && origin && !sameOrigin(req, origin) && !allowed(origin)) {
      const body: ApiErrorBody = { error: "Requests from this site aren't allowed", code: 'FORBIDDEN' };
      res.status(403).json(body);
      return;
    }
    next();
  });

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));

  const attempts = options.authRateLimit ?? env.AUTH_RATE_LIMIT;
  const ipOf = clientIpReader(options.netlifyProxySecret ?? env.NETLIFY_PROXY_SECRET);
  const limitAttempts: RequestHandler =
    attempts > 0
      ? rateLimit({
          windowMs: 15 * 60 * 1000,
          limit: attempts,
          standardHeaders: 'draft-8',
          legacyHeaders: false,
          // ipKeyGenerator groups an IPv6 address with its /56, which one visitor can otherwise rotate through.
          keyGenerator: (req) => ipKeyGenerator(ipOf(req)),
          handler: (_req, res) => {
            const body: ApiErrorBody = { error: 'Too many attempts. Try again in a few minutes', code: 'RATE_LIMITED' };
            res.status(429).json(body);
          },
        })
      : (_req, _res, next) => next();

  for (const [path, router] of apiRouters(limitAttempts)) app.use(path, router);
  if (options.apiDocs ?? env.API_DOCS) app.use('/api', docsRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
