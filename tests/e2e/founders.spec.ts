import { test, expect } from '@playwright/test';

test.describe('Founders page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/founders');
  });

  test('shows total founding slot count', async ({ page }) => {
    // "25" appears in multiple places — use first() to avoid strict-mode violation
    await expect(page.getByText(/25/).first()).toBeVisible();
  });

  test('slot badge is visible in nav', async ({ page }) => {
    // The nav badge renders "{open} of 25 founding slots open"
    await expect(page.getByText(/founding slots open/i)).toBeVisible();
  });

  test('apply form is visible and has required fields', async ({ page }) => {
    const form = page.locator('form');
    await expect(form).toBeVisible();
    await expect(page.locator('input[name="name"], input[placeholder*="name" i]').first()).toBeVisible();
    await expect(page.locator('input[name="email"], input[type="email"]').first()).toBeVisible();
  });

  test('apply form shows validation error on empty submit', async ({ page }) => {
    const submitBtn = page.getByRole('button', { name: /apply|submit|join/i });
    await submitBtn.click();
    const hasError =
      await page.locator('[data-error], .error, [aria-invalid="true"]').count() > 0
      || await page.locator('input:invalid').count() > 0;
    expect(hasError).toBe(true);
  });

  test('successful submission shows confirmation', async ({ page }) => {
    const ts = Date.now();
    await page.locator('input[name="name"], input[placeholder*="Your name" i]').first().fill('Test Vendor');
    await page.locator('input[name="shop_name"], input[placeholder*="shop name" i]').first().fill(`Test Shop ${ts}`);
    await page.locator('input[name="shop_url"], input[placeholder*="url" i], input[type="url"]').first().fill('https://example.com');
    await page.locator('input[name="email"], input[type="email"]').first().fill(`test+${ts}@example.com`);

    const descArea = page.locator('textarea').first();
    if (await descArea.isVisible()) await descArea.fill('Test description for e2e testing');

    await page.getByRole('button', { name: /apply|submit|join/i }).click();

    await expect(page.getByText(/thank|success|touch/i).first()).toBeVisible({ timeout: 10_000 });
  });
});
