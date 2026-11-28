import { describe, expect, it } from 'vitest';
import { withStrictSsl } from '../src/lib/prisma';

describe('database connection security', () => {
  it('turns the weaker SSL modes into verify-full, keeping the rest of the URL', () => {
    const neon =
      'postgresql://user:p%40ss@ep-cool-1-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require';
    expect(withStrictSsl(neon)).toBe(
      'postgresql://user:p%40ss@ep-cool-1-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=verify-full&channel_binding=require',
    );
    expect(withStrictSsl('postgresql://h/db?connect_timeout=5&sslmode=prefer')).toBe(
      'postgresql://h/db?connect_timeout=5&sslmode=verify-full',
    );
    expect(withStrictSsl('postgresql://h/db?sslmode=verify-ca')).toBe('postgresql://h/db?sslmode=verify-full');
  });

  it('leaves local and already-strict URLs alone', () => {
    for (const url of [
      'postgresql://medi:medi@localhost:5432/medi_cloud',
      'postgresql://h/db?sslmode=disable',
      'postgresql://h/db?sslmode=verify-full',
      'postgresql://h/db?application_name=sslmode=require-ish',
    ])
      expect(withStrictSsl(url)).toBe(url);
  });
});
