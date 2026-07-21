# PMMY Relaunch — Claude Notes

## Project Overview
Next.js 14 App Router project. Landing page + vendor auth + admin dashboard + public founders page.
Stack: Next.js 14, React 19, Tailwind CSS 3, Supabase PostgreSQL, Resend email, Vercel deployment.

## Key Conventions

### Supabase clients
- **Server components / page.tsx**: create client inline with `createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)` — do NOT use `getSupabaseServiceClient()` from lib/supabase.ts (module-level URL capture can be stale in SSR context)
- **API routes**: use `getSupabaseServiceClient()` from lib/supabase.ts — fine there
- **Client components**: use `getSupabaseClient()` from lib/supabase.ts

### vendors table — what columns exist
The `vendors` table (from `001_initial_schema.sql`) has: `id, user_id, business_name, category, location_lat, location_lng, zip_code, subscription_tier, stripe_customer_id, etsy_shop_id, shopify_domain, is_active, created_at`.
- **`email` does NOT exist on `vendors`** — it lives in `auth.users`. Fetch via `serviceClient().auth.admin.getUserById(userId)` and merge into the response.
- **`email_verified`** — use `authUser.email_confirmed_at != null` from the same admin call.
- Profile columns (`description, website, phone, avatar_url, social_instagram, social_facebook, social_tiktok`) were added by `016_vendor_profile_columns.sql` — do NOT select them unless that migration has been run.

### Supabase `.eq()` on user-editable text fields
Do NOT use `.eq('status', 'value')` for filtering on columns that users/admins write to. PostgREST exact match silently fails if stored value has hidden whitespace. Instead: fetch all rows, then filter in JS with `.trim() === 'value'`.

### Supabase nested selects + TypeScript
When casting a nested Supabase select result to a specific type, use `(row.relation as unknown) as YourType` — direct `as YourType` fails TS when the inferred array type doesn't overlap.

### CSS in scoped pages (e.g. /founders)
Put all page-specific CSS in a `.css` file alongside the page (`founders.css`) and import it as a side-effect (`import './founders.css'`). Do NOT render a `<style>` tag inside a Server Component body — this causes React hydration mismatches.

### next.config.mjs
Puppeteer packages belong under `experimental.serverComponentsExternalPackages` — NOT root-level `serverExternalPackages` (that's Next.js 15 only).

### TypeScript + CSS imports
`custom.d.ts` at project root declares `declare module '*.css'` so TypeScript accepts side-effect CSS imports.

### Admin auth
Admin routes check for `pmmy-admin-session` HTTP-only cookie containing a JWT with `{ role: 'admin' }`. JWT_SECRET from env.

### Admin `csv` export map
`const csv: Record<Section, () => void>` in `app/admin/page.tsx` — every Section value must have an entry or TypeScript errors. Add `sectionId: () => {}` for sections that don't export data.

### ES6 shorthand property pitfall in style objects
Never use a variable name as an ES6 shorthand key in React inline style objects when the key and variable name differ. E.g. `{ borderBottom: border }` not `{ borderBottom }` when the variable is named `border`.

### Founders page specifics
- `export const dynamic = 'force-dynamic'` — always SSR, never cached
- Fonts: Fraunces (serif), JetBrains Mono, Inter — loaded via `next/font/google` with CSS variables `--fv-serif`, `--fv-mono`, `--fv-sans`
- Status values for `founding_vendor_applications`: `pending | approved | declined` (never "rejected")
- Notification emails go to: `jmerb00@gmail.com` and `archiegcimafranca@gmail.com`
- 25 total founding slots

### Vendor Categories (2-tier)
- Table: `vendor_categories` — `id, name, slug, parent_id (self-ref FK), is_hidden, sort_order, created_at`
- Admin CRUD at `/api/admin/categories` (GET tree, POST, PATCH, DELETE)
- Public read (visible only) at `/api/categories` — used by signup form
- Subcategories cannot have children (2-tier max enforced in API)
- No hide/show button in UI — `is_hidden` exists in DB but is not exposed in VendorCategoryManager
- `toSlug()`: `name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-')`

### Email Automation
- Tables: `email_sequences`, `email_steps` (FK → sequences, CASCADE), `email_logs` (FK → steps, CASCADE)
- API routes under `/api/admin/email-automation/` — all admin-authed
  - `sequences/route.ts` — GET (with nested steps), POST, PATCH, DELETE
  - `steps/route.ts` — POST, PATCH, DELETE
  - `logs/route.ts` — GET (with nested step+sequence names), POST `action: 'schedule'`, POST `action: 'send'`
- Email send uses Resend; dev mode (no RESEND_API_KEY) logs to console and marks as sent
- Step schedule: `delay_days` (relative, days after trigger) OR `scheduled_at` (absolute datetime), both nullable
- Log status values: `pending | sent | failed`
- Admin UI: `app/admin/EmailAutomation.tsx` — Sequences tab (accordion, step editor slide panel) + Send Log tab (filterable, manual Send button)

### Rate Limiting
- Implemented in `lib/rate-limit.ts` — in-memory sliding-window Map, module-level, per-process
- **Only works with `next start`** (persistent process). In `next dev` the Map resets per-request → 429 never fires
- Rate limit key = client IP (`x-forwarded-for` → `x-real-ip` → `'unknown'`)
- Limits per endpoint:
  - `POST /api/auth/login` — 10 / min
  - `POST /api/auth/signup` — 5 / hr
  - `POST /api/auth/forgot-password` — 10 / hr
  - `POST /api/deals` — 10 / min
  - `GET/PATCH /api/vendors` — 20 / min
- **How to test manually** (requires prod build):
  ```bash
  npm run build && npm run start
  # In another terminal:
  for i in $(seq 1 15); do curl -s -o /dev/null -w "%{http_code}\n" -X POST http://localhost:3000/api/auth/login -H "Content-Type: application/json" -d '{"email":"test@example.com","password":"wrong"}'; done
  # Expect: 401×10, then 429
  ```
- **Playwright test** (`tests/e2e/auth.spec.ts` › "login endpoint enforces rate limit") skips in dev mode; run with:
  ```bash
  npm run build && npm run start &
  TEST_PROD=1 npx playwright test auth --grep "rate limit"
  ```

### Deal form — Category → Subcategory pattern
- `app/vendors/dashboard/page.tsx` `CreateDeal` component fetches `/api/categories` on mount
- Interfaces: `DbSubCategory { id, name, slug }`, `DbCategory { id, name, slug, subcategories }`
- State: `cat` (parent slug), `subcat` (subcategory slug, empty string if none selected)
- Subcategory `<select>` renders only when selected parent has subcategories
- Submission sends `subcat || cat` as `category` value — most specific slug wins
- Edit mode: on categories load, resolves stored slug against parent list first, then subcategory list, pre-selects both dropdowns

## Migrations Run
- `migrations/001_initial_schema.sql` — vendors, deals, coupon_redemptions
- `migrations/013_founding_vendor_applications.sql` — founding_vendor_applications table
- `migrations/014_vendor_categories.sql` — vendor_categories (2-tier, self-ref FK) ⚠️ run in Supabase
- `migrations/015_email_automation.sql` — email_sequences, email_steps, email_logs ⚠️ run in Supabase
- `migrations/016_vendor_profile_columns.sql` — adds description, website, phone, avatar_url, social_* to vendors ⚠️ run in Supabase

## Environment Variables
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
JWT_SECRET=
RESEND_API_KEY=
NEXT_PUBLIC_APP_URL=
NEXT_PUBLIC_FROM_EMAIL=
```
