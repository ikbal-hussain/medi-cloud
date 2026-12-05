import { expect, test } from '@playwright/test';
import { WEB_URL } from '../playwright.config';
import { collectAppErrors, DEMO, logIn, openAs } from './helpers';

test.describe('session', () => {
  test('a first visit asks once who is logged in, with no failed requests or errors', async ({ page }) => {
    const errors = collectAppErrors(page);
    const sessionCalls: number[] = [];
    const failures: string[] = [];
    page.on('response', (r) => {
      if (r.url().includes('/api/auth/session')) sessionCalls.push(r.status());
      if (r.status() >= 400) failures.push(`${r.status()} ${r.url()}`);
    });
    await page.goto('/');
    await expect(page.getByRole('button', { name: /log in/i }).first()).toBeVisible();
    expect(sessionCalls).toEqual([200]);
    expect(failures).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('logs in with a cookie page scripts cannot read, keeps it across a reload, and logs out', async ({
    page,
    context,
  }) => {
    await page.goto('/');
    await page
      .getByRole('button', { name: /log in/i })
      .first()
      .click();
    await page
      .getByRole('textbox', { name: /email/i })
      .or(page.locator('input[type=email]'))
      .first()
      .fill(DEMO.doctor.email);
    await page.locator('input[type=password]').fill(DEMO.doctor.password);
    await page.getByRole('button', { name: 'Sign In' }).last().click();
    await expect(page.getByText('Welcome back, John')).toBeVisible();

    const [cookie] = (await context.cookies()).filter((c) => c.name === 'medi_session');
    expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Strict', path: '/' });
    expect(await page.evaluate(() => document.cookie)).not.toContain('medi_session');
    expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).toBe('{}');

    await page.reload();
    await expect(page.getByText('Welcome back, John')).toBeVisible();
    await page.getByRole('button', { name: /logout/i }).click();
    await expect(page.getByRole('button', { name: /log in/i }).first()).toBeVisible();

    // The server ended the session: the old cookie no longer logs anyone in, even if a copy was kept.
    await context.addCookies([cookie!]);
    await page.reload();
    await expect(page.getByRole('button', { name: /log in/i }).first()).toBeVisible();
  });

  test('says why a login failed', async ({ page }) => {
    await page.goto('/');
    await page
      .getByRole('button', { name: /log in/i })
      .first()
      .click();
    await page.locator('input[type=email]').fill(DEMO.doctor.email);
    await page.locator('input[type=password]').fill('wrong-password');
    await page.getByRole('button', { name: 'Sign In' }).last().click();
    await expect(page.getByText('Invalid email or password')).toBeVisible();

    await page.route('**/api/auth/login', (r) => r.abort());
    await page.getByRole('button', { name: 'Sign In' }).last().click();
    await expect(page.getByText("Can't reach the server")).toBeVisible();
  });

  test("won't show the login page while the browser is still logged in (logout couldn't reach the server)", async ({
    page,
  }) => {
    await openAs(page, DEMO.admin);
    await page.route('**/api/auth/logout', (r) => r.abort());
    await page.route('**/api/auth/session', (r) => r.abort());
    await page.getByRole('button', { name: /logout/i }).click();
    await expect(page.getByRole('alert')).toContainText("Couldn't log out");
    await expect(page.getByText('Welcome back, Sarah')).toBeVisible();

    // Back online, logging out works.
    await page.unroute('**/api/auth/logout');
    await page.unroute('**/api/auth/session');
    await page.getByRole('button', { name: /logout/i }).click();
    await expect(page.getByRole('button', { name: /log in/i }).first()).toBeVisible();
  });

  test('says so when the browser refuses the login cookie', async ({ page }) => {
    await page.goto('/');
    // The API accepts the login, but the browser keeps no cookie (as when cookies are blocked for the site).
    await page.route('**/api/auth/login', (r) =>
      r.fulfill({
        json: {
          user: {
            id: crypto.randomUUID(),
            email: DEMO.doctor.email,
            name: 'Dr. John Smith',
            role: 'DOCTOR',
            tenantId: crypto.randomUUID(),
          },
          tenant: { id: crypto.randomUUID(), name: 'City Hospital', createdAt: new Date().toISOString() },
        },
      }),
    );
    await page
      .getByRole('button', { name: /log in/i })
      .first()
      .click();
    await page.locator('input[type=email]').fill(DEMO.doctor.email);
    await page.locator('input[type=password]').fill(DEMO.doctor.password);
    await page.getByRole('button', { name: 'Sign In' }).last().click();
    await expect(page.getByText('Allow cookies for this site')).toBeVisible();
  });

  test('a stale session cookie just shows the login page', async ({ page, context }) => {
    const errors = collectAppErrors(page);
    await context.addCookies([{ name: 'medi_session', value: 'not-a-real-session', url: WEB_URL }]);
    await page.goto('/');
    await expect(page.getByRole('button', { name: /log in/i }).first()).toBeVisible();
    expect(errors).toEqual([]);
    // The API cleared it, so the browser stops sending it.
    expect((await context.cookies()).filter((c) => c.name === 'medi_session')).toEqual([]);
  });

  test('a session ended elsewhere sends the app back to the login page on the next request', async ({ page }) => {
    await openAs(page, DEMO.admin);
    // Log the same session out from "another tab": the server forgets it.
    await page.request.post('/api/auth/logout');
    await page.getByRole('link', { name: 'Patients', exact: true }).click();
    await expect(page.getByRole('button', { name: /log in/i }).first()).toBeVisible();
  });

  test('shows a retry screen while the server is unreachable, then recovers', async ({ page }) => {
    await logIn(page.request, DEMO.admin);
    await page.route('**/api/auth/session', (r) => r.abort());
    await page.goto('/');
    await expect(page.getByText("Can't reach Medi Cloud right now")).toBeVisible();
    await page.unroute('**/api/auth/session');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByText('Welcome back, Sarah')).toBeVisible();
  });
});
