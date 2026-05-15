import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';

const ETSY_CLIENT_ID     = process.env.ETSY_CLIENT_ID!;
const ETSY_CLIENT_SECRET = process.env.ETSY_CLIENT_SECRET!;
const APP_URL            = process.env.NEXT_PUBLIC_APP_URL || 'https://pmmy.com';
const REDIRECT_URI       = `${APP_URL}/api/etsy/callback`;

const serviceSupabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code  = searchParams.get('code');
  const state = searchParams.get('state');
  const error = searchParams.get('error');

  const cookieStore = await cookies();
  const storedState    = cookieStore.get('etsy_oauth_state')?.value;
  const codeVerifier   = cookieStore.get('etsy_pkce_verifier')?.value;

  if (error || !code) {
    return NextResponse.redirect(`${APP_URL}/vendors/dashboard?etsy=denied`);
  }

  if (!state || state !== storedState || !codeVerifier) {
    return NextResponse.redirect(`${APP_URL}/vendors/dashboard?etsy=error&reason=state_mismatch`);
  }

  // Exchange code for tokens
  const tokenRes = await fetch('https://api.etsy.com/v3/public/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type:    'authorization_code',
      client_id:     ETSY_CLIENT_ID,
      redirect_uri:  REDIRECT_URI,
      code,
      code_verifier: codeVerifier,
    }),
  });

  if (!tokenRes.ok) {
    const err = await tokenRes.text();
    console.error('Etsy token exchange failed:', err);
    return NextResponse.redirect(`${APP_URL}/vendors/dashboard?etsy=error&reason=token_exchange`);
  }

  const tokens = await tokenRes.json() as {
    access_token: string;
    refresh_token: string;
    expires_in: number;
    token_type: string;
  };

  // Get Etsy shop details
  let shopId = '';
  let shopName = '';
  try {
    const meRes = await fetch('https://openapi.etsy.com/v3/application/users/me', {
      headers: {
        'x-api-key': ETSY_CLIENT_ID,
        Authorization: `Bearer ${tokens.access_token}`,
      },
    });
    if (meRes.ok) {
      const me = await meRes.json();
      shopId   = String(me.shop_id || '');
      shopName = me.shop_name || '';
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

  // Save tokens to vendor row
  const expiresAt = new Date(Date.now() + tokens.expires_in * 1000).toISOString();
  await serviceSupabase
    .from('vendors')
    .update({
      etsy_shop_id:           shopId   || null,
      etsy_shop_name:         shopName || null,
      etsy_access_token:      tokens.access_token,
      etsy_refresh_token:     tokens.refresh_token,
      etsy_token_expires_at:  expiresAt,
    })
    .eq('user_id', session.user.id);

  // Clear PKCE cookies
  const response = NextResponse.redirect(`${APP_URL}/vendors/dashboard?etsy=connected`);
  response.cookies.delete('etsy_pkce_verifier');
  response.cookies.delete('etsy_oauth_state');
  return response;
}
