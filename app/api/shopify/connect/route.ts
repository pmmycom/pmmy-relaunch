import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

const SHOPIFY_API_KEY = process.env.SHOPIFY_API_KEY!;
const APP_URL        = process.env.NEXT_PUBLIC_APP_URL || 'https://pmmy.com';
const REDIRECT_URI   = `${APP_URL}/api/shopify/callback`;
const SCOPES         = 'read_products,read_price_rules,read_discounts,write_webhooks';

function normalizeShopDomain(raw: string): string {
  const clean = raw.trim().toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '');
  return clean.includes('.myshopify.com') ? clean : `${clean}.myshopify.com`;
}

export async function GET(request: NextRequest) {
  if (!SHOPIFY_API_KEY) {
    return NextResponse.json({ error: 'SHOPIFY_API_KEY not configured' }, { status: 500 });
  }

  const shop = request.nextUrl.searchParams.get('shop')?.trim();
  if (!shop) {
    return NextResponse.json({ error: 'shop parameter is required' }, { status: 400 });
  }

  const shopDomain = normalizeShopDomain(shop);
  if (!/^[a-zA-Z0-9][a-zA-Z0-9\-]*\.myshopify\.com$/.test(shopDomain)) {
    return NextResponse.json({ error: 'Invalid Shopify shop domain' }, { status: 400 });
  }

  // Auth check — only logged-in vendors can initiate
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (toSet) => {
          toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        },
      },
    },
  );
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    return NextResponse.redirect(new URL(`${APP_URL}/auth/login`));
  }

  const state = crypto.randomUUID();

  // Build URL manually — URLSearchParams encodes commas as %2C which breaks Shopify scope parsing
  const authUrl =
    `https://${shopDomain}/admin/oauth/authorize` +
    `?client_id=${SHOPIFY_API_KEY}` +
    `&scope=${SCOPES}` +                               // commas must stay literal
    `&redirect_uri=${encodeURIComponent(REDIRECT_URI)}` +
    `&state=${state}`;

  const response = NextResponse.redirect(authUrl);
  response.cookies.set('shopify_oauth_state',  state,      { httpOnly: true, secure: true, sameSite: 'lax', maxAge: 600 });
  response.cookies.set('shopify_oauth_shop',   shopDomain, { httpOnly: true, secure: true, sameSite: 'lax', maxAge: 600 });
  return response;
}
