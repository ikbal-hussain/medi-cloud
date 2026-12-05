import { expect, test } from '@playwright/test';
import { apiAs, createPatient, DEMO, openAs, unique } from './helpers';

// Every test sets up its own data, so any one can run alone or be retried.
test.describe('day-to-day flows', () => {
  test('receptionist registers a patient', async ({ page }) => {
    const patient = `Asha ${unique()}`;
    await openAs(page, DEMO.receptionist);
    await page.getByRole('link', { name: 'Patients', exact: true }).click();
    await page.getByRole('button', { name: /Add Patient/ }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Full name').fill(patient);
    await dialog.getByLabel('Age').fill('29');
    await dialog.getByLabel('Gender').selectOption('Female');
    await dialog.getByLabel('Phone number').fill('98640-12345');
    await dialog.getByLabel('Address').fill('Garuajhar, Assam');
    await dialog.getByLabel('Type').selectOption('IPD');
    await dialog.getByRole('button', { name: 'Register patient' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByText(patient)).toBeVisible();
  });

  test('doctor writes a prescription', async ({ page }) => {
    const patient = `Bina ${unique()}`;
    await createPatient(DEMO.receptionist, patient);
    await openAs(page, DEMO.doctor);
    await page.getByRole('link', { name: 'Prescriptions', exact: true }).click();
    await page.getByRole('button', { name: /New Prescription/ }).click();
    const dialog = page.getByRole('dialog');
    const patientSelect = dialog.getByLabel('Patient');
    await expect(patientSelect.locator('option', { hasText: patient })).toHaveCount(1);
    const value = await patientSelect
      .locator('option')
      .evaluateAll(
        (options, name) => (options as HTMLOptionElement[]).find((o) => o.text.includes(name))?.value,
        patient,
      );
    expect(value).toBeTruthy();
    await patientSelect.selectOption(value!);
    await dialog.getByLabel('Diagnosis').fill('Viral fever');
    await dialog.getByLabel('Medications').fill('Paracetamol 650mg - every 6 hours for 3 days');
    await dialog.getByRole('button', { name: 'Save prescription' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByText('Viral fever')).toBeVisible();
  });

  test('admin adds staff; a short password is refused with the reason', async ({ page }) => {
    await openAs(page, DEMO.admin);
    await page.getByRole('link', { name: 'Staff', exact: true }).click();
    await page.getByRole('button', { name: /Add Staff/ }).click();
    const dialog = page.getByRole('dialog');
    const email = `rina.${unique()}@city.com`;
    await dialog.getByLabel('Email').fill(email);
    await dialog.getByLabel('Full name').fill('Rina Das');
    await dialog.getByLabel('Role').selectOption('RECEPTIONIST');
    await dialog.getByLabel('Password').fill('abc123');
    await dialog.getByRole('button', { name: 'Add staff member' }).click();
    // Refused in the form itself, with the same reason the API gives (both use the shared schema).
    await expect(dialog.getByText('Password must be at least 8 characters')).toBeVisible();

    // The form stays open after a refusal: fix the password and send it again.
    await dialog.getByLabel('Password').fill('long-enough-1');
    await dialog.getByRole('button', { name: 'Add staff member' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByText(email)).toBeVisible();
  });

  test('another hospital sees none of it, in the API or the app', async ({ page }) => {
    const patient = `Chandra ${unique()}`;
    await createPatient(DEMO.receptionist, patient);

    // The API itself must not return it: the app also filters by hospital, which would hide a leak.
    const galaxy = await apiAs(DEMO.otherAdmin);
    const res = await galaxy.get('/api/patients');
    expect(res.ok()).toBeTruthy();
    expect(JSON.stringify(await res.json())).not.toContain(patient);
    await galaxy.dispose();

    await openAs(page, DEMO.otherAdmin);
    const loaded = page.waitForResponse((r) => r.url().endsWith('/api/patients') && r.request().method() === 'GET');
    await page.getByRole('link', { name: 'Patients', exact: true }).click();
    await loaded;
    await expect(page.getByText(patient)).toHaveCount(0);
  });

  test('a new hospital registers and lands on its dashboard', async ({ page }) => {
    await page.goto('/');
    await page
      .getByRole('button', { name: /register|get started|sign up/i })
      .first()
      .click();
    const inputs = page.locator('form input');
    const texts = ['Sunrise Clinic', 'Dr. Owner'];
    for (let i = 0, t = 0; i < (await inputs.count()); i++) {
      const type = await inputs.nth(i).getAttribute('type');
      await inputs
        .nth(i)
        .fill(
          type === 'email' ? `owner.${unique()}@sunrise.test` : type === 'password' ? 'long-enough-1' : texts[t++]!,
        );
    }
    await page.locator('form button[type=submit]').click();
    await expect(page.getByText('Sunrise Clinic').first()).toBeVisible();
    await expect(page.getByText(/Welcome back/)).toBeVisible();
  });
});

test.describe('editing and real URLs', () => {
  test('a doctor edits and discharges a patient, and cannot delete one', async ({ page }) => {
    const patient = `Dipa ${unique()}`;
    await createPatient(DEMO.receptionist, patient);
    await openAs(page, DEMO.doctor);
    await page.getByRole('link', { name: 'Patients', exact: true }).click();
    await page.getByRole('link', { name: patient }).click();
    await expect(page).toHaveURL(/\/app\/patients\/[0-9a-f-]+$/);
    await expect(page.getByRole('heading', { name: patient })).toBeVisible();

    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Phone number').fill('98640-00000');
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByText('98640-00000')).toBeVisible();

    await page.getByRole('button', { name: 'Discharge' }).click();
    await expect(page.getByText('Discharged', { exact: true })).toBeVisible();
    // A doctor may not delete patients at all.
    await expect(page.getByRole('button', { name: 'Delete', exact: true })).toHaveCount(0);
  });

  test('a receptionist deletes a patient with no records after confirming', async ({ page }) => {
    const patient = `Eli ${unique()}`;
    await createPatient(DEMO.receptionist, patient);
    await openAs(page, DEMO.receptionist);
    await page.goto('/app/patients');
    await page.getByRole('button', { name: `Delete ${patient}` }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByText(patient)).toHaveCount(0);
  });

  test('pages have their own URLs that survive a reload, and the browser back button works', async ({ page }) => {
    await openAs(page, DEMO.admin);
    await page.getByRole('link', { name: 'Staff', exact: true }).click();
    await expect(page).toHaveURL(/\/app\/staff$/);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Staff' })).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/\/app$/);
  });

  test('a receptionist opening the prescriptions URL directly is told no, without asking the API', async ({ page }) => {
    const forbidden: string[] = [];
    page.on('response', (r) => r.status() === 403 && forbidden.push(r.url()));
    await openAs(page, DEMO.receptionist);
    await page.goto('/app/prescriptions');
    await expect(page.getByText("You don't have access to this page.")).toBeVisible();
    expect(forbidden).toEqual([]);
  });

  test('dark mode can be switched on and is remembered', async ({ page }) => {
    await openAs(page, DEMO.doctor);
    const html = page.locator('html');
    await page.getByRole('button', { name: /^Theme: / }).click(); // system → light
    await page.getByRole('button', { name: /^Theme: / }).click(); // light → dark
    await expect(html).toHaveClass(/dark/);
    await page.reload();
    await expect(html).toHaveClass(/dark/);
  });
});
