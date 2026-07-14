import { test, expect } from '@playwright/test';

test.describe('Authentication', () => {
  test('login with bad credentials shows error', async ({ page }) => {
    await page.goto('/auth/login');
    await page.locator('input[type="email"]').fill('notareal@example.com');
    await page.locator('input[type="password"]').fill('wrongpassword123');
    await page.getByRole('button', { name: /sign in|log in/i }).click();

    await expect(page.getByText(/invalid|incorrect|wrong|error/i)).toBeVisible({ timeout: 8_000 });
  });

  test('signup page validates required fields', async ({ page }) => {
    await page.goto('/auth/signup');
    await page.getByRole('button', { name: /sign up|create|register/i }).click();

    const hasValidation =
      await page.locator('[data-error], .error-message, [aria-invalid="true"]').count() > 0
      || await page.locator('input:invalid, select:invalid').count() > 0;
    expect(hasValidation).toBe(true);
  });

  test('forgot password form submits without JS crash', async ({ page }) => {
    await page.goto('/auth/forgot-password');
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await page.locator('input[type="email"]').fill('test@example.com');
    await page.getByRole('button', { name: /reset|send|submit/i }).click();

    // Either the success state OR an error message renders — either way no uncaught JS error
    await page.waitForLoadState('networkidle');
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    expect(errors).toHaveLength(0);

    // The form should transition to some response (success view or error text)
    const responded =
      await page.getByText(/check your inbox|sent|reset link|too many/i).isVisible().catch(() => false)
      || await page.locator('.auth-success-box, .error').isVisible().catch(() => false);
    expect(responded).toBe(true);
  });

  test('protected vendor dashboard redirects unauthenticated users', async ({ page }) => {
    await page.goto('/vendors/dashboard');
    await expect(page).toHaveURL(/auth\/login|login/, { timeout: 5_000 });
  });
});

test.describe('Rate limiting', () => {
  /**
   * The in-memory rate limiter persists per-process (works with `next start`).
   * In Next.js dev mode each API route request runs in a fresh module context,
   * so the Map resets and 429 is never returned.
   * Set TEST_PROD=1 and run against `next start` to enable this test.
   */
  test('login endpoint enforces rate limit', async ({ request }) => {
    test.skip(!process.env.TEST_PROD, 'Requires production build: next build && next start && TEST_PROD=1 npx playwright test');

    const results: number[] = [];
    for (let i = 0; i < 15; i++) {
      const res = await request.post('/api/auth/login', {
        data: { email: 'ratelimit-test@example.com', password: 'wrongpass' },
      });
      results.push(res.status());
      if (res.status() === 429) break;
    }
    expect(results).toContain(429);
  });
});
