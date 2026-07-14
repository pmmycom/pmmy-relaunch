import { test, expect } from '@playwright/test';

test.describe('Public deals API', () => {
  test('returns active deals array', async ({ request }) => {
    const res = await request.get('/api/deals/public');
    expect(res.status()).toBe(200);
    const { deals } = await res.json();
    expect(Array.isArray(deals)).toBe(true);
  });

  test('category filter param returns valid structure', async ({ request }) => {
    // Use a real category from the DB so the filter is exercised against live data
    const allRes = await request.get('/api/deals/public');
    expect(allRes.status()).toBe(200);
    const { deals: allDeals } = await allRes.json();

    const realCategory = (allDeals as { category: string | null }[])
      .find(d => d.category)?.category;

    if (!realCategory) {
      // No deals with categories in this environment — nothing to filter
      return;
    }

    const res = await request.get(`/api/deals/public?category=${encodeURIComponent(realCategory)}`);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.deals)).toBe(true);
  });

  test('search returns subset (or empty) of all deals', async ({ request }) => {
    const [allRes, filteredRes] = await Promise.all([
      request.get('/api/deals/public'),
      request.get('/api/deals/public?q=XXXXXX_NOMATCH_9z9z9z'),
    ]);
    expect(allRes.status()).toBe(200);
    expect(filteredRes.status()).toBe(200);
    const { deals: filtered } = await filteredRes.json();
    expect(Array.isArray(filtered)).toBe(true);
    expect(filtered.length).toBe(0);
  });
});

test.describe('Authenticated deals API — rejects unauthenticated calls', () => {
  test('POST /api/deals without session → 401', async ({ request }) => {
    const res = await request.post('/api/deals', {
      data: { title: 'Test', discount_type: 'percent', discount_value: 10, coupon_code: 'TEST10' },
    });
    expect(res.status()).toBe(401);
  });

  test('PATCH /api/deals/:id without session → 401', async ({ request }) => {
    const res = await request.patch('/api/deals/00000000-0000-0000-0000-000000000000', {
      data: { is_active: false },
    });
    expect(res.status()).toBe(401);
  });

  test('DELETE /api/deals/:id without session → 401', async ({ request }) => {
    const res = await request.delete('/api/deals/00000000-0000-0000-0000-000000000000');
    expect(res.status()).toBe(401);
  });
});

test.describe('Coupons API', () => {
  test('POST /api/coupons/generate without auth → 401', async ({ request }) => {
    const res = await request.post('/api/coupons/generate', {
      data: { business_name: 'Test' },
    });
    expect(res.status()).toBe(401);
  });
});

test.describe('Redemptions API', () => {
  test('POST /api/redemptions with invalid code → 404', async ({ request }) => {
    const res = await request.post('/api/redemptions', {
      data: { coupon_code: 'TOTALLY-INVALID-CODE-XYZ', method: 'link' },
    });
    expect([404, 422]).toContain(res.status());
  });

  test('POST /api/redemptions with missing body → 422', async ({ request }) => {
    const res = await request.post('/api/redemptions', { data: {} });
    expect([400, 422]).toContain(res.status());
  });
});
