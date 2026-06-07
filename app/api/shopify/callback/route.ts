import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import crypto from 'crypto';

const SHOPIFY_API_KEY    = process.env.SHOPIFY_API_KEY!;
const SHOPIFY_API_SECRET = process.env.SHOPIFY_API_SECRET!;
const APP_URL            = process.env.NEXT_PUBLIC_APP_URL || 'https://pmmy.com';
const REDIRECT_URI       = `${APP_URL}/api/shopify/callback`;
const API_VERSION        = process.env.SHOPIFY_API_VERSION || '2024-01';

const serviceSupabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

// Verify Shopify HMAC on callback query params
function verifyHmac(params: URLSearchParams): boolean {
  if (!SHOPIFY_API_SECRET) return false;
  const hmac = params.get('hmac');
  if (!hmac || hmac.length !== 64) return false;
  try {
    const pairs: string[] = [];
    params.forEach((v, k) => { if (k !== 'hmac') pairs.push(`${k}=${v}`); });
    pairs.sort();
    const digest = crypto
      .createHmac('sha256', SHOPIFY_API_SECRET)
      .update(pairs.join('&'))
      .digest('hex');
    // Both must be 64-char hex strings for timingSafeEqual
    return crypto.timingSafeEqual(
      Buffer.from(digest, 'hex'),
      Buffer.from(hmac,   'hex'),
    );
  } catch {
    return false;
  }
}

// Register a Shopify webhook
async function registerWebhook(shop: string, token: string, topic: string) {
  await fetch(`https://${shop}/admin/api/${API_VERSION}/webhooks.json`, {
    method: 'POST',
    headers: {
      'Content-Type':         'application/json',
      'X-Shopify-Access-Token': token,
    },
    body: JSON.stringify({
      webhook: {
        topic,
        address: `${APP_URL}/api/shopify/webhook`,
        format: 'json',
      },
    }),
  });
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code  = searchParams.get('code');
  const shop  = searchParams.get('shop');
  const state = searchParams.get('state');

  const cookieStore = await cookies();
  const storedState = cookieStore.get('shopify_oauth_state')?.value;
  const storedShop  = cookieStore.get('shopify_oauth_shop')?.value;

  // Validate state + HMAC
  if (!code || !shop || !state || state !== storedState || shop !== storedShop) {
    return NextResponse.redirect(`${APP_URL}/vendors/dashboard?shopify=error&reason=state_mismatch`);
  }

  if (!verifyHmac(searchParams)) {
    return NextResponse.redirect(`${APP_URL}/vendors/dashboard?shopify=error&reason=hmac_invalid`);
  }

  // Exchange code for access token (now returns expiring token + refresh_token)
  const tokenRes = await fetch(`https://${shop}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: SHOPIFY_API_KEY, client_secret: SHOPIFY_API_SECRET, code, expiring: '1' }),
  });

  if (!tokenRes.ok) {
    return NextResponse.redirect(`${APP_URL}/vendors/dashboard?shopify=error&reason=token_exchange`);
  }

  const tokens = await tokenRes.json() as {
    access_token: string;
    scope: string;
    refresh_token?: string;
    expires_in?: number;
    refresh_token_expires_in?: number;
  };

  // DEBUG — log full Shopify token response to see if expires_in / refresh_token are present
  console.log('[Shopify OAuth] token response keys:', Object.keys(tokens));
  console.log('[Shopify OAuth] has expires_in:', !!tokens.expires_in, '| value:', tokens.expires_in);
  console.log('[Shopify OAuth] has refresh_token:', !!tokens.refresh_token);

  const { access_token, scope } = tokens;
  const expiresAt = tokens.expires_in
    ? new Date(Date.now() + tokens.expires_in * 1000).toISOString()
    : null;

  // Fetch shop name
  let shopName = shop;
  try {
    const shopRes = await fetch(`https://${shop}/admin/api/${API_VERSION}/shop.json`, {
      headers: { 'X-Shopify-Access-Token': access_token },
    });
    if (shopRes.ok) {
      const { shop: shopData } = await shopRes.json();
      shopName = shopData.name || shop;
    }
  } catch { /* non-critical */ }

  // Authenticate the calling vendor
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
    return NextResponse.redirect(`${APP_URL}/auth/login`);
  }

  // Save tokens + shop info to vendor row
  await serviceSupabase
    .from('vendors')
    .update({
      shopify_domain:            shop,
      shopify_shop_name:         shopName,
      shopify_access_token:      access_token,
      shopify_refresh_token:     tokens.refresh_token ?? null,
      shopify_token_expires_at:  expiresAt,
      shopify_scope:             scope,
    })
    .eq('user_id', session.user.id);

  // Webhooks are configured via the Shopify Dev Dashboard (write_webhooks scope removed in 2026+)

  const response = NextResponse.redirect(`${APP_URL}/vendors/dashboard?shopify=connected`);
  response.cookies.delete('shopify_oauth_state');
  response.cookies.delete('shopify_oauth_shop');
  return response;
}
