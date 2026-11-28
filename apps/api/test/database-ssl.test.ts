import { parse } from 'pg-connection-string';
import { describe, expect, it } from 'vitest';
import { withStrictSsl } from '../src/lib/database-url';

/** The sslmode pg itself will use for this URL. */
const pgMode = (url: string) => parse(url).sslmode;

const NEON = 'postgresql://user:p%40ss@ep-cool-1-pooler.ap-southeast-1.aws.neon.tech/neondb';

describe('database connection security', () => {
  it('turns the weaker SSL modes into verify-full, keeping the rest of the URL', () => {
    expect(withStrictSsl(`${NEON}?sslmode=require&channel_binding=require`)).toBe(
      `${NEON}?sslmode=verify-full&channel_binding=require`,
    );
    expect(withStrictSsl('postgresql://h/db?connect_timeout=5&sslmode=prefer')).toBe(
      'postgresql://h/db?connect_timeout=5&sslmode=verify-full',
    );
    expect(withStrictSsl('postgresql://h/db?sslmode=verify-ca')).toBe('postgresql://h/db?sslmode=verify-full');
  });

  it('can not be slipped past: pg sees verify-full whatever the URL looks like', () => {
    for (const url of [
      `${NEON}?sslmode=require&channel_binding=require&sslmode=require`, // repeated
      `${NEON}?sslmode=verify-full&sslmode=require`, // pg reads the last one
      `${NEON}?sslmode=require\n`, // a trailing newline from `echo … | vercel env add`
      `  ${NEON}?sslmode=require\r\n`,
      `${NEON}?sslmode=%72equire`, // percent-encoded value
      `${NEON}?ssl%6Dode=require`, // percent-encoded key
      `${NEON}?sslmode=require#fragment`,
    ]) {
      expect(pgMode(url), url).not.toBe('verify-full');
      expect(pgMode(withStrictSsl(url)), url).toBe('verify-full');
    }
  });

  it('leaves alone local URLs and explicit choices', () => {
    for (const url of [
      'postgresql://medi:medi@localhost:5432/medi_cloud', // local: no TLS
      'postgresql://h/db?sslmode=disable',
      'postgresql://h/db?sslmode=no-verify',
      'postgresql://h/db?sslmode=verify-full',
      'postgresql://h/db?sslmode=require&sslrootcert=/ca.pem&uselibpqcompat=true', // libpq meanings, on purpose
      'postgresql://h/db?application_name=x&options=sslmode%3Drequire', // not the sslmode parameter
    ])
      expect(withStrictSsl(url)).toBe(url);
  });
});
