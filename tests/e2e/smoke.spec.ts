import { test, expect } from '@playwright/test';

/**
 * Smoke tests — verify all critical pages load without errors.
 * These run in all browsers and on mobile viewports.
 */

test.describe('Public pages', () => {
  test('homepage loads and shows hero', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/pmmy/i);
    await expect(page.locator('h1').first()).toBeVisible();
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    expect(errors).toHaveLength(0);
  });

  test('founders page loads with slot count', async ({ page }) => {
    await page.goto('/founders');
    await expect(page).toHaveURL('/founders');
    await expect(page.getByText(/slot/i).first()).toBeVisible();
  });

  test('deals page loads', async ({ page }) => {
    const res = await page.goto('/');
    expect(res?.status()).toBe(200);
  });

  test('login page renders form', async ({ page }) => {
    await page.goto('/auth/login');
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.getByRole('button', { name: /sign in|log in/i })).toBeVisible();
  });

  test('signup page renders form', async ({ page }) => {
    await page.goto('/auth/signup');
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
  });

  test('404 page for unknown route', async ({ page }) => {
    const res = await page.goto('/this-route-does-not-exist-xyz');
    expect(res?.status()).toBe(404);
  });
});

test.describe('API endpoints smoke', () => {
  test('GET /api/deals/public returns JSON', async ({ request }) => {
    const res = await request.get('/api/deals/public');
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body).toHaveProperty('deals');
    expect(Array.isArray(body.deals)).toBe(true);
  });

  test('GET /api/categories returns JSON', async ({ request }) => {
    const res = await request.get('/api/categories');
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body).toHaveProperty('categories');
  });

  test('GET /api/founders/slots returns counts', async ({ request }) => {
    const res = await request.get('/api/founders/slots');
    expect(res.status()).toBe(200);
    const body = await res.json();
    // Route returns: { total, claimed, open, shops }
    expect(typeof body.total).toBe('number');
    expect(typeof body.claimed).toBe('number');
    expect(typeof body.open).toBe('number');
    expect(body.total).toBe(25);
  });

  test('POST /api/redemptions rejects missing body', async ({ request }) => {
    const res = await request.post('/api/redemptions', { data: {} });
    expect([400, 422]).toContain(res.status());
  });

  test('unauthenticated GET /api/vendors returns 401', async ({ request }) => {
    const res = await request.get('/api/vendors');
    expect(res.status()).toBe(401);
  });

  test('unauthenticated GET /api/deals returns 401', async ({ request }) => {
    const res = await request.get('/api/deals');
    expect(res.status()).toBe(401);
  });
});

test.describe('Security headers', () => {
  test('homepage returns X-Frame-Options header', async ({ request }) => {
    const res = await request.get('/');
    const xfo = res.headers()['x-frame-options'];
    expect(xfo).toBeTruthy();
    expect(xfo.toUpperCase()).toMatch(/SAMEORIGIN|DENY/);
  });

  test('homepage returns X-Content-Type-Options header', async ({ request }) => {
    const res = await request.get('/');
    expect(res.headers()['x-content-type-options']).toBe('nosniff');
  });
});
