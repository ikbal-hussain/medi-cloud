// Pure helpers for the database URL (no environment or database access, so scripts and tests can use them freely).

const WEAK_SSL_MODES = new Set(['prefer', 'require', 'verify-ca']);

/**
 * Asks for full certificate checks: rewrites `sslmode=prefer|require|verify-ca` to `verify-full`.
 *
 * Hosted databases (Neon included) hand out URLs with `sslmode=require`. pg 8 treats that as `verify-full`: encrypt,
 * check the certificate chain, and check it names this host. From pg 9 it will mean what it means in libpq, "encrypt
 * but don't check", which lets anyone between the API and the database pose as the database. Spelling out verify-full
 * keeps today's protection through that upgrade.
 *
 * It reads the query string the way pg does (URLSearchParams; the last `sslmode` wins; percent-encoding decoded) and
 * replaces every `sslmode`, so a repeated or encoded parameter can't slip past. Deliberately left alone:
 * - no `sslmode` at all (local databases), `disable`, `no-verify` and `verify-full`: the operator's explicit choice;
 * - URLs with `uselibpqcompat`: the operator opted into libpq's meanings on purpose (e.g. `require` with a private CA);
 * - `SSLMODE=` and other spellings pg itself ignores, and the PGSSLMODE environment variable.
 */
export function withStrictSsl(raw: string): string {
  const url = raw.trim();
  const queryAt = url.indexOf('?');
  if (queryAt === -1) return url;
  const hashAt = url.indexOf('#', queryAt);
  const params = new URLSearchParams(url.slice(queryAt + 1, hashAt === -1 ? undefined : hashAt));
  if (params.has('uselibpqcompat')) return url;
  const mode = params.getAll('sslmode').at(-1);
  if (!mode || !WEAK_SSL_MODES.has(mode)) return url;
  params.set('sslmode', 'verify-full'); // replaces every copy
  return `${url.slice(0, queryAt)}?${params}${hashAt === -1 ? '' : url.slice(hashAt)}`;
}
