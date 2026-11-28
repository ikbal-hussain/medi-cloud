import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';
import { env } from '../config/env';

// The visitor's IP address, for rate limits.
//
// Normally that's `req.ip`, which honours X-Forwarded-For only from the proxies TRUST_PROXY says to trust.
// The live web app is different: Netlify proxies /api to the API on Vercel, and Vercel replaces X-Forwarded-For with
// the address that connected to it, which is Netlify's. Every visitor would then share a handful of Netlify addresses
// and one rate limit. Netlify does send the visitor's address in X-Nf-Client-Connection-Ip (overwriting any value
// the visitor sent), but anyone can send that header straight to Vercel. So it is believed only when the request
// also carries X-Nf-Sign: a token Netlify signs with NETLIFY_PROXY_SECRET (HS256) on every proxied request.

const base64url = (value: string) => Buffer.from(value, 'base64url');

/** True if `token` is a current, correctly signed X-Nf-Sign token for this secret. */
export function verifyNetlifySignature(token: string, secret: string, nowSeconds = Date.now() / 1000): boolean {
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [header, payload, signature] = parts as [string, string, string];
  try {
    if (JSON.parse(base64url(header).toString('utf8'))?.alg !== 'HS256') return false;
    const expected = createHmac('sha256', secret).update(`${header}.${payload}`).digest();
    const given = base64url(signature);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return false;
    const claims = JSON.parse(base64url(payload).toString('utf8'));
    return claims?.iss === 'netlify' && typeof claims.exp === 'number' && claims.exp > nowSeconds;
  } catch {
    return false;
  }
}

/** Reads the visitor's IP; `secret` is NETLIFY_PROXY_SECRET (tests pass their own). */
export const clientIpReader =
  (secret = env.NETLIFY_PROXY_SECRET) =>
  (req: Request): string => {
    const signature = req.get('x-nf-sign');
    const forwarded = req.get('x-nf-client-connection-ip')?.trim();
    if (secret && signature && forwarded && verifyNetlifySignature(signature, secret)) return forwarded;
    return req.ip ?? req.socket.remoteAddress ?? 'unknown';
  };
