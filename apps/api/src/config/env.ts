import { z } from 'zod';

/**
 * Every setting the API reads, validated once at startup. Empty values count as unset.
 * Documented for operators in .env.example.
 */

/** True on Vercel or with NODE_ENV=production: local-dev fallbacks below must never be used there. */
export const isDeployed = Boolean(process.env['VERCEL']) || process.env['NODE_ENV'] === 'production';

const DURATION_UNITS = { s: 1, m: 60, h: 3600, d: 86_400 } as const;

/** Whole seconds (3600) or a number with a unit (30m, 12h, 7d), in milliseconds; NaN if neither. */
export function parseDuration(value: string): number {
  const match = /^(\d+)\s*([smhd]?)$/.exec(value.trim());
  if (!match) return NaN;
  const unit = (match[2] || 's') as keyof typeof DURATION_UNITS;
  return Number(match[1]) * DURATION_UNITS[unit] * 1000;
}

const duration = (name: string, fallback: string) =>
  z
    .string()
    .default(fallback)
    .transform((v) => parseDuration(v))
    .refine((ms) => Number.isFinite(ms) && ms > 0, {
      error: `${name} must be seconds (e.g. 3600) or a duration like 30m, 12h or 7d`,
    });

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string({ error: 'DATABASE_URL is required (see apps/api/.env.example)' }).min(1),
  /** A login ends after this long without a request (milliseconds once parsed). */
  SESSION_IDLE_TIMEOUT: duration('SESSION_IDLE_TIMEOUT', '12h'),
  /** A login ends this long after it started, however active (milliseconds once parsed). */
  SESSION_MAX_AGE: duration('SESSION_MAX_AGE', '7d'),
  /** Comma-separated browser origins allowed to call the API (CORS, and the origin check on changes); `*` matches
   *  within one host label. */
  CORS_ORIGINS: z.string().default('https://medi-cloud-app.netlify.app'),
  /** Login/register attempts per IP per 15 minutes; 0 turns the limit off. */
  AUTH_RATE_LIMIT: z.coerce.number().int().min(0).default(20),
  LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal', 'silent']).optional(),
  /** Proxies in front of the API whose X-Forwarded-For to trust for the client IP (rate limits). 0 = none.
   *  Defaults to 1 on Vercel; set it when running behind nginx or a load balancer. */
  TRUST_PROXY: z.coerce.number().int().min(0).optional(),
  /** Serve the interactive API docs at /api/docs and the OpenAPI document at /api/openapi.json. */
  API_DOCS: z.stringbool().default(true),
  /** The secret Netlify signs proxied requests with (its `signed` redirect option). When set, a request carrying a
   *  valid X-Nf-Sign is known to come through the Netlify site, so its X-Nf-Client-Connection-Ip is the visitor's IP. */
  NETLIFY_PROXY_SECRET: z.string().min(32, { error: 'NETLIFY_PROXY_SECRET must be at least 32 characters' }).optional(),
});

export type Env = Omit<z.infer<typeof schema>, 'LOG_LEVEL' | 'TRUST_PROXY'> & {
  LOG_LEVEL: NonNullable<z.infer<typeof schema>['LOG_LEVEL']>;
  TRUST_PROXY: number;
  corsOrigins: string[];
};

export function loadEnv(source: NodeJS.ProcessEnv): Env {
  const cleaned = Object.fromEntries(
    Object.entries(source).filter(([, value]) => value !== undefined && value.trim() !== ''),
  );
  const parsed = schema.safeParse(cleaned);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid API configuration:\n${problems}`);
  }
  const value = parsed.data;
  // Sessions renew at most once a minute, so a shorter idle timeout would log out people who are using the app.
  if (value.SESSION_IDLE_TIMEOUT < 5 * 60_000) {
    throw new Error('Invalid API configuration:\n  SESSION_IDLE_TIMEOUT: must be at least 5 minutes');
  }
  if (value.SESSION_IDLE_TIMEOUT > value.SESSION_MAX_AGE) {
    throw new Error('Invalid API configuration:\n  SESSION_IDLE_TIMEOUT: must not be longer than SESSION_MAX_AGE');
  }
  return {
    ...value,
    LOG_LEVEL: value.LOG_LEVEL ?? (value.NODE_ENV === 'test' ? 'silent' : 'info'),
    TRUST_PROXY: value.TRUST_PROXY ?? (source['VERCEL'] ? 1 : 0),
    corsOrigins: value.CORS_ORIGINS.split(',')
      .map((o) => o.trim())
      .filter(Boolean),
  };
}

export const env = loadEnv(process.env);
