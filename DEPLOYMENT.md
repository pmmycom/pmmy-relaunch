# PMMY.com — Production Deployment Checklist

## 1. Supabase — Promote to Production

### Migrations to run (in order)
```sql
-- Run each file in Supabase SQL Editor:
migrations/001_initial_schema.sql
migrations/013_founding_vendor_applications.sql
migrations/014_vendor_categories.sql
migrations/015_email_automation.sql
```

### RLS Policies — verify all tables are protected
```sql
-- Check that all tables have RLS enabled:
SELECT schemaname, tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public';
-- Every table should show rowsecurity = true
```

### PostGIS RPC — verify function exists
```sql
-- Required by /api/deals/public for geo search:
SELECT routine_name FROM information_schema.routines
WHERE routine_name = 'get_nearby_deals';

-- Required by /r/[code] for redemption counter:
SELECT routine_name FROM information_schema.routines
WHERE routine_name = 'increment_deal_redemptions';
```

---

## 2. Environment Variables

Set all of these in Vercel → Project → Settings → Environment Variables (Production):

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://[project-ref].supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | From Supabase → Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | From Supabase → Settings → API (**keep secret**) |
| `JWT_SECRET` | Random 64-char string (`openssl rand -hex 32`) |
| `RESEND_API_KEY` | From resend.com → API Keys |
| `NEXT_PUBLIC_APP_URL` | `https://pmmy.com` |
| `NEXT_PUBLIC_FROM_EMAIL` | `noreply@pmmy.com` (must be verified in Resend) |
| `ADMIN_EMAIL` | Admin login email |
| `ADMIN_PASSWORD` | Admin login password (strong, 16+ chars) |
| `OPENAI_API_KEY` | For `/api/ai/coupon-copy` |
| `STRIPE_SECRET_KEY` | Live key from Stripe dashboard |
| `STRIPE_WEBHOOK_SECRET` | From Stripe → Webhooks → Signing Secret |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Live publishable key |

**Never commit secrets to git. Verify `.env.local` is in `.gitignore`.**

---

## 3. Vercel Deployment

```bash
# Install Vercel CLI
npm i -g vercel

# Link project (first time)
vercel link

# Deploy to production
vercel --prod
```

Or push to `main` branch if auto-deploy is configured.

### Build settings (Vercel project settings)
- Framework preset: **Next.js**
- Build command: `npm run build`
- Output directory: `.next`
- Node.js version: **18.x** (not 20.x — puppeteer-core compatibility)

---

## 4. Custom Domain (pmmy.com + pmmydeals.com)

### In Vercel → Project → Domains:
1. Add `pmmy.com` → set as production domain
2. Add `www.pmmy.com` → redirect to `pmmy.com`
3. Add `pmmydeals.com` → redirect to `pmmy.com`
4. Add `www.pmmydeals.com` → redirect to `pmmy.com`

### DNS records (at your registrar):
```
# pmmy.com
A     @     76.76.21.21       (Vercel IP)
CNAME www   cname.vercel-dns.com

# pmmydeals.com
A     @     76.76.21.21
CNAME www   cname.vercel-dns.com
```

### Resend email domain verification (for noreply@pmmy.com):
Add SPF, DKIM, DMARC records as shown in Resend → Domains → pmmy.com.

---

## 5. Stripe Webhooks (Production)

In Stripe Dashboard → Developers → Webhooks → Add endpoint:
- URL: `https://pmmy.com/api/stripe/webhook`
- Events to listen for:
  - `checkout.session.completed`
  - `customer.subscription.updated`
  - `customer.subscription.deleted`
  - `invoice.payment_failed`

Copy the **Signing Secret** → set as `STRIPE_WEBHOOK_SECRET` env var.

---

## 6. Playwright E2E Tests

```bash
# Install browsers (first time)
npx playwright install

# Run smoke tests against local dev server
npm run dev &
npx playwright test --project=chromium

# Run full suite against production
TEST_BASE_URL=https://pmmy.com npx playwright test

# View HTML report
npx playwright show-report
```

### Manual cross-browser QA checklist
- [ ] Chrome (Windows + Mac)
- [ ] Safari (Mac + iOS)
- [ ] Firefox
- [ ] Edge
- [ ] Android Chrome (DevTools device emulation or real device)

### Lighthouse audit (target ≥ 90)
```bash
# In Chrome: DevTools → Lighthouse → Mobile → Generate report
# Or CLI:
npx lighthouse https://pmmy.com --output html --output-path ./lighthouse-report.html
```

---

## 7. Final Smoke Test (post-deploy)

Run through every user flow manually in production:

### Public
- [ ] `pmmy.com` loads, hero visible, no JS errors in console
- [ ] `/founders` page loads with correct slot count
- [ ] Deal browsing works (search, filter by category)
- [ ] QR code `pmmy.com/qr/[code]` generates PNG and SVG
- [ ] Coupon redirect `pmmy.com/r/[code]` redirects to vendor destination

### Vendor auth
- [ ] Sign up → email verification arrives → can log in
- [ ] Login with wrong password → error message shown
- [ ] Forgot password → reset email arrives → can reset

### Vendor dashboard
- [ ] Can create a deal
- [ ] Deal appears in "My Listings"
- [ ] Can edit and deactivate a deal
- [ ] Analytics show views and redemptions

### Admin dashboard
- [ ] `/admin` login works with `ADMIN_EMAIL` / `ADMIN_PASSWORD`
- [ ] Overview KPIs load
- [ ] Founders applications visible, status change works
- [ ] Email automation sequences can be created
- [ ] Category manager shows categories

### Email delivery (Resend)
- [ ] Founder application confirmation email sent
- [ ] Vendor verification email delivered
- [ ] Password reset email delivered
- [ ] Email automation "Send" button delivers email

---

## 8. Post-Launch Monitoring

- **Vercel Analytics** — enable in Vercel → Project → Analytics
- **Supabase Dashboard** → Database → Usage for query performance
- **Resend Dashboard** — monitor delivery rates and bounces
- **Stripe Dashboard** — monitor payments and subscription changes

---

## 9. Security Checklist

- [ ] `JWT_SECRET` is a random 64-char string (not `change-in-production`)
- [ ] `SUPABASE_SERVICE_ROLE_KEY` is not exposed to the client (no `NEXT_PUBLIC_` prefix)
- [ ] `ADMIN_PASSWORD` is strong (16+ chars, mixed case, symbols)
- [ ] All Supabase tables have `ENABLE ROW LEVEL SECURITY`
- [ ] Rate limiting active on: login (10/min), signup (5/hr), forgot-password (3/hr), admin-login (5/5min)
- [ ] API routes return consistent error format (no stack traces in production)
- [ ] `.env.local` is in `.gitignore`
- [ ] Stripe webhook signature verified in `/api/stripe/webhook`

---

## 10. Rollback Plan

If a deployment breaks production:

```bash
# In Vercel dashboard → Deployments → click previous deployment → Promote to Production
# Or via CLI:
vercel rollback
```

Database: Supabase has point-in-time recovery — contact Supabase support for rollback if a bad migration runs.
