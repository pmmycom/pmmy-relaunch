# PMMY.com - Landing Page & Vendor Platform

A modern Next.js 14 web application with Tailwind CSS styling, Supabase Auth, and PostgreSQL. Convert local deals to AI-powered coupons.

## Features

### Landing Page
- **Sticky Navigation** with mobile hamburger menu
- **Hero Section** with interactive AI coupon generator widget
- **Trust Bar** with animated counters
- **Category Tiles** (Restaurants, Retail, Services, Groceries)
- **How It Works** steps with visual connectors
- **Featured Deals** showcase
- **Vendor CTA** with pricing grid
- **Etsy Integration** section
- **Responsive Design** (375px mobile, 768px tablet, 1440px desktop)

### Authentication System (Supabase Auth)
- **Vendor Signup** — email, password, business details, geolocation, ZIP code
- **Email Verification** — Supabase sends confirmation email automatically
- **Secure Login** — Supabase Auth session with auto-refresh tokens
- **Forgot Password** — Supabase sends reset email automatically
- **Reset Password** — form to set new password from email link
- **Auth Callback** — exchanges Supabase codes for sessions (email confirm + OAuth)
- **Logout** — clears Supabase session
- **Protected Routes** — middleware blocks `/vendors/*` when not authenticated

### Technology Stack
- **Framework**: Next.js 14 with App Router
- **Styling**: Tailwind CSS 3
- **Authentication**: Supabase Auth (session cookies, email verification, password reset)
- **Database**: Supabase PostgreSQL with Row-Level Security
- **Email**: Supabase Auth (configurable with Resend)
- **Deployment**: Vercel-ready

## Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Environment Setup

Copy `.env.local.example` to `.env.local`:

```bash
cp .env.local.example .env.local
```

Fill in your credentials:

```
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
RESEND_API_KEY=optional-for-emails
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_FROM_EMAIL=noreply@pmmy.com
```

### 3. Setup Supabase

1. Create a free project at [supabase.com](https://supabase.com)
2. Go to **SQL Editor → New Query**
3. Paste the contents of `migrations/001_initial_schema.sql`
4. Run the migration — this creates all tables, RLS policies, and the vendor auto-create trigger

### 4. Configure Supabase Auth Redirect URLs

In your Supabase project: **Authentication → URL Configuration**

Add these to **Redirect URLs**:
```
http://localhost:3000/auth/callback
https://your-domain.com/auth/callback
```

Set **Site URL** to your production domain.

### 5. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Project Structure

```
app/
├── page.tsx                  Landing page
├── layout.tsx                Root layout
├── globals.css               Global styles
├── api/auth/
│   ├── signup/route.ts       Create user via Supabase Auth
│   ├── login/route.ts        Sign in via Supabase Auth
│   ├── logout/route.ts       Sign out and clear session
│   ├── forgot-password/      Send Supabase password reset email
│   └── verify-email/         Legacy verification redirect
├── auth/
│   ├── callback/route.ts     Supabase code exchange (email confirm + OAuth)
│   ├── signup/page.tsx       Signup form
│   ├── login/page.tsx        Login form
│   ├── forgot-password/      Password reset request form
│   ├── reset-password/       New password form (from reset email)
│   └── verify-email/         Email verification status page
└── vendors/
    └── dashboard/page.tsx    Protected vendor dashboard

components/                   Landing page UI components
lib/
├── auth.ts                   Supabase Auth helpers
├── supabase.ts               Lazy-initialized Supabase clients
└── constants.ts              All static content, routes, colors
middleware.ts                 Supabase session check for /vendors routes
migrations/001_initial_schema.sql
```

## Authentication Flow

**Signup:**
1. User fills form (email, password, business name, category, lat/lng, ZIP)
2. `supabase.auth.signUp()` creates the auth user and passes vendor data as metadata
3. Database trigger auto-creates `vendors` record from metadata
4. Supabase sends verification email automatically
5. User clicks email link → `/auth/callback` exchanges code → redirected to dashboard

**Login:**
1. `supabase.auth.signInWithPassword()` authenticates the user
2. Supabase checks email is confirmed (`email_confirmed_at`)
3. Session cookies (`sb-access-token`, `sb-refresh-token`) are set automatically
4. Redirected to `/vendors/dashboard`

**Password Reset:**
1. User submits email at `/auth/forgot-password`
2. `supabase.auth.resetPasswordForEmail()` sends reset email
3. User clicks email link → `/auth/callback?next=/auth/reset-password`
4. `/auth/reset-password` page calls `supabase.auth.updateUser({ password })`
5. User is redirected to login

**Protected Routes:**
Middleware reads Supabase session from cookies → redirects to `/auth/login` if missing or expired → attaches `x-user-id` and `x-user-email` headers if valid

## Database Schema

```
vendors             — user_id (FK auth.users), business_name, category, lat/lng, zip_code, subscription_tier, integrations
deals               — vendor_id (FK vendors), title, description, discount_type, coupon_code, time windows, views, redemptions
coupon_redemptions  — deal_id (FK deals), token (UUID, one-time use), consumer_ip, redeemed_at
```

RLS policies enforce that vendors only access their own data.
A database trigger auto-creates a `vendors` row when a new `auth.users` row is inserted.

## Deploy to Vercel

```bash
git push origin main
# Import repository at vercel.com
# Add environment variables (same as .env.local)
# Add production URL to Supabase redirect URLs
```

## Testing

```bash
npm run build     # Check for TypeScript and build errors
npm run dev       # Start dev server
npm run lint      # Lint check
```

### Auth Testing Checklist

1. Sign up at `/auth/signup` — check Supabase Auth dashboard for new user
2. Check email inbox for verification link — click it
3. Confirm redirect to `/vendors/dashboard` after verification
4. Logout and verify redirect to `/auth/login`
5. Login again — confirm session and redirect
6. Visit `/vendors/dashboard` without login — confirm redirect to login
7. Test forgot password — check email for reset link
8. Click reset link → `/auth/reset-password` → set new password → login with new password

### Responsive Testing

| Breakpoint | Width |
|------------|-------|
| Mobile     | 375px |
| Tablet     | 768px |
| Desktop    | 1440px |

## Security

- All passwords managed by Supabase Auth (bcrypt internally)
- Sessions use Supabase JWTs (auto-rotated with refresh tokens)
- RLS policies enforce row-level data isolation
- Middleware blocks unauthenticated access to `/vendors/*`
- One-time use tokens for coupon redemptions with IP logging

**Before Production:**
- Configure custom SMTP in Supabase (or Resend integration)
- Enable email confirmation requirement in Supabase Auth settings
- Add production domain to Supabase redirect URLs
- Enable HTTPS on Vercel
- Review Supabase RLS policies

## Key Commands

```bash
npm run dev       # Start dev server (http://localhost:3000)
npm run build     # Build for production
npm start         # Start production server
npm run lint      # Run linter
```

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Missing Supabase credentials | Add to `.env.local` before running |
| Email verification not working | Add `/auth/callback` to Supabase redirect URLs |
| Password reset link broken | Check `NEXT_PUBLIC_APP_URL` in `.env.local` |
| Protected route redirects to login | Check Supabase session cookies in browser devtools |
| Build fails | Clear `.next` folder: `rm -rf .next && npm run build` |
| RLS policy errors | Re-run `migrations/001_initial_schema.sql` |
| Vendor record not created | Check Supabase trigger `on_auth_user_created` is active |

## External Docs

- [Next.js Docs](https://nextjs.org/docs)
- [Supabase Auth](https://supabase.com/docs/guides/auth)
- [Supabase SSR Guide](https://supabase.com/docs/guides/auth/server-side/nextjs)
- [Tailwind CSS](https://tailwindcss.com)


## Test Users
chianboy10@gmail.com
12345678

chianboy2009@gmail.com
12345678

archiegcimafranca@gmail.com
12345678
87654321

Example Real USA Addresses (with coordinates):

Address: 777 Brockton Ave, Abington, MA 02351
Coords: 42.1215, -71.0125

Address: 30 Memorial Dr, Avon, MA 02322
Coords: 42.1384, -71.0186

Address: 141 Washington Ave Ext, Albany, NY 12205
Coords: 42.6865, -73.8193

Address: 300 Colony Place, Plymouth, MA 02360
Coords: 41.9366, -70.669

## manual inser vendor

INSERT INTO public.vendors (user_id, business_name, category, location_lat, location_lng, zip_code, is_active)
VALUES (
  'd33bb139-2a25-4484-becc-bd5d76577448',  -- your user id from the JWT
  'Archie''s Food Park',
  'restaurant'::category_enum,
  42.1215,
  -71.0125,
  '02351',
  TRUE
);


--- 

Built with Next.js 14, Tailwind CSS, and Supabase
