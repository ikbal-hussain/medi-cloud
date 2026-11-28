import { PrismaPg } from '@prisma/adapter-pg';
import { env } from '../config/env';
import { PrismaClient } from '../generated/prisma/client';

/**
 * Asks for full certificate checks on an encrypted connection, whatever the URL's sslmode says.
 * Hosted databases (Neon included) hand out URLs with `sslmode=require`. Today the pg driver treats that as
 * `verify-full`: encrypt, check the certificate chain, and check it names this host. From pg v9 it will mean what it
 * means in libpq, "encrypt but don't check", which lets anyone between the API and the database pose as the database.
 * Spelling out verify-full keeps today's protection through that upgrade. `disable` and URLs without sslmode (local
 * databases) are left alone.
 */
export function withStrictSsl(url: string): string {
  return url.replace(/([?&]sslmode=)(prefer|require|verify-ca)(?=&|#|$)/i, '$1verify-full');
}

// One client (and connection pool) per process. A 5 s connect timeout keeps a database outage well inside
// Vercel's function time limit, so callers get a quick 503 instead of a hung request.
const adapter = new PrismaPg({ connectionString: withStrictSsl(env.DATABASE_URL), connectionTimeoutMillis: 5000 });

export const prisma = new PrismaClient({ adapter });
