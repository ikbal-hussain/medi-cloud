import { expect, request, type APIRequestContext, type Page } from '@playwright/test';
import { WEB_URL } from '../playwright.config';

export const DEMO = {
  admin: { email: 'admin@city.com', password: 'admin123' },
  doctor: { email: 'doc@city.com', password: 'doc123' },
  receptionist: { email: 'nurse@city.com', password: 'nurse123' },
  otherAdmin: { email: 'admin@galaxy.com', password: 'admin123' },
} as const;

export const unique = () => Date.now().toString(36).slice(-6);

type Who = { email: string; password: string };

/** Logs in through the app's /api with this client: it keeps the session cookie, like a browser. */
export async function logIn(client: APIRequestContext, who: Who) {
  const res = await client.post('/api/auth/login', { data: who });
  expect(res.ok(), `login as ${who.email}`).toBeTruthy();
}

/** A separate API client logged in as a demo user (its own cookies). Dispose of it when done. */
export async function apiAs(who: Who) {
  const client = await request.newContext({ baseURL: WEB_URL });
  await logIn(client, who);
  return client;
}

/** Registers a patient through the API, so a test doesn't depend on another test having done it. */
export async function createPatient(who: Who, name: string) {
  const client = await apiAs(who);
  const res = await client.post('/api/patients', {
    data: {
      name,
      age: 40,
      gender: 'Female',
      type: 'IPD',
      phoneNumber: '555-0199',
      address: 'Ward 3',
      admissionDate: '2026-11-27',
    },
  });
  expect(res.ok(), 'create patient').toBeTruthy();
  await client.dispose();
}

/** Logs in through the API and opens the app with that session (fast path for tests not about login).
 *  page.request shares the page's cookies, so the session cookie it gets is the browser's. */
export async function openAs(page: Page, who: Who) {
  await logIn(page.request, who);
  await page.goto('/');
  await expect(page.getByText(/Welcome back/)).toBeVisible();
}

/** Console errors from the app itself (the browser's own "Failed to load resource" lines are expected for 4xx). */
export function collectAppErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text());
  });
  return errors;
}

/** The number shown on a dashboard stat card. */
export async function stat(page: Page, label: string) {
  const card = page
    .locator('div.rounded-xl')
    .filter({ has: page.getByText(label, { exact: true }) })
    .first();
  return (await card.locator('p.text-3xl').innerText()).trim();
}
