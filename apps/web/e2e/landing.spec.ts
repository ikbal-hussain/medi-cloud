import { expect, test } from '@playwright/test';

test.describe('landing page', () => {
  test('the footer links go to real places, and its buttons open the forms', async ({ page }) => {
    await page.goto('/');
    const footer = page.getByRole('contentinfo');
    await expect(footer).toBeVisible();

    await expect(footer.getByRole('link', { name: /API docs/ })).toHaveAttribute('href', '/api/docs');
    expect((await page.request.get('/api/docs')).ok(), 'API docs answer through the app').toBeTruthy();
    await expect(footer.getByRole('link', { name: /Source code/ })).toHaveAttribute(
      'href',
      'https://github.com/ikbal-hussain/medi-cloud',
    );

    await footer.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('heading', { name: 'Welcome Back' })).toBeVisible();
  });

  test('the demo button opens the log-in form with the demo accounts', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Try the live demo' }).first().click();
    await expect(page.getByText('Demo Accounts:')).toBeVisible();
  });

  for (const width of [320, 375]) {
    test(`fits a ${width} px phone screen without sideways scrolling`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBe(0);
    });
  }

  test('opening a link to a section lands on that section', async ({ page }) => {
    await page.goto('/#roles');
    await expect(page.getByRole('heading', { name: 'The right access for every role' })).toBeInViewport();
  });
});
