# PMMY.com - Landing Page & Vendor Platform

A modern Next.js 14 web application with Tailwind CSS styling, vendor authentication, and Supabase integration. Convert local deals to AI-powered coupons.

## ✨ Features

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

### Authentication System
- **Vendor Signup** with email verification
- **Secure Login** with JWT tokens
- **Forgot Password** recovery flow
- **Email Verification** tokens
- **Logout** functionality
- **Protected Routes** middleware for vendors
- **HTTP-Only Cookies** for secure session management

### Technology Stack
- **Framework**: Next.js 14 with App Router
- **Styling**: Tailwind CSS 3
- **Authentication**: Custom JWT + bcryptjs
- **Database**: Supabase PostgreSQL
- **Email**: Resend (optional)
- **Deployment**: Vercel-ready

## 🚀 Quick Start

### 1. Clone & Install

```bash
# Install dependencies
npm install
```

### 2. Environment Setup

Copy `.env.local.example` to `.env.local`:

```bash
cp .env.local.example .env.local
```

Edit `.env.local` with your credentials:

```
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
JWT_SECRET=your-random-secret-(generate-with-openssl-rand--base64-32)
RESEND_API_KEY=optional-for-emails
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 3. Setup Supabase

1. Create free project at [supabase.com](https://supabase.com)
2. Go to SQL Editor → New Query
3. Copy contents of `migrations/001_initial_schema.sql`
4. Execute the migration
5. Copy credentials to `.env.local`

### 4. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## 📁 Project Structure

```
app/
├── page.tsx              - Landing page
├── layout.tsx            - Root layout
├── globals.css           - Global styles
├── api/auth/             - Auth API routes
├── auth/                 - Auth pages (signup, login, etc)
└── vendors/              - Protected vendor routes

components/              - React components
lib/                    - Utilities (auth, supabase, constants)
middleware.ts           - Route protection
migrations/             - Database schema
tailwind.config.ts      - Tailwind theming
```

## 🔐 Authentication Flow

**Signup Path:**
User fills form → Password hashed → Vendor created → Verification email sent → User verifies email → Ready to login

**Login Path:**
Email & password → Hash compared → JWT generated → HTTP-only cookie set → Redirect to dashboard

**Protected Routes:**
Middleware checks JWT in cookies → Redirects to login if invalid → Allows access if valid

## 📧 Email (Optional)

The system logs email links to console in development. For production emails:

1. Get API key from [resend.com](https://resend.com)
2. Set `RESEND_API_KEY` in `.env.local`
3. Uncomment email code in API routes
4. Customize email templates as needed

## 🎨 Customization

All static content is in `lib/constants.ts`:
- Landing page text, numbers, categories
- Pricing tiers
- Trust statistics
- How-it-works steps

Colors & fonts in `tailwind.config.ts`:
- Custom color scheme (navy, teal, amber)
- Font families (Syne, Epilogue, DM Mono)
- Animations & effects

## 🌐 Deploy to Vercel

```bash
# Push to GitHub
git push origin main

# Visit vercel.com and import repository
# Add environment variables
# Deploy automatically on push
```

## 🧪 Testing

### Build & Test Locally

```bash
npm run build     # Check for build errors
npm run dev       # Test in dev mode
npm run lint      # Run TypeScript checks
```

### Authentication Testing

1. Sign up with email/password
2. Check console for verification link
3. Visit verify link to confirm email
4. Log in with credentials
5. Access `/vendors/dashboard` (protected route)
6. Logout and verify redirected to login

### Responsive Testing

Test at these viewport widths:
- Mobile: 375px
- Tablet: 768px
- Desktop: 1440px

All layouts should work properly at these breakpoints.

## 🔒 Security

- Passwords hashed with bcryptjs (10 rounds)
- JWTs expire after 7 days
- HTTP-only cookies prevent XSS
- RLS policies in Supabase database
- Middleware protects vendor routes

**Before Production:**
- Generate new random `JWT_SECRET`
- Enable HTTPS on Vercel
- Test rate limiting on auth endpoints
- Review Supabase RLS policies
- Set up backup system

## 📚 Key Commands

```bash
npm run dev       # Start dev server
npm run build     # Build for production
npm start         # Start production server
npm run lint      # Run linter
```

## 🐛 Troubleshooting

| Issue | Solution |
|-------|----------|
| Missing Supabase credentials | Add to `.env.local` before build |
| RLS policy errors | Run migrations/001_initial_schema.sql |
| Email not sending | Add RESEND_API_KEY and uncomment code |
| Protected route redirects to login | Check JWT_SECRET matches |
| Build fails | Clear `.next` folder: `rm -rf .next` |

## 📖 Documentation

- [Next.js Docs](https://nextjs.org/docs)
- [Tailwind CSS](https://tailwindcss.com)
- [Supabase Guides](https://supabase.com/docs)
- [JWT Explanation](https://jwt.io/introduction)

---

**Built with Next.js 14, Tailwind CSS, and Supabase** ✨
