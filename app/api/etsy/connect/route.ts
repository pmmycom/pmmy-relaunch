import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

// Etsy OAuth 2.0 with PKCE
// Docs: https://developers.etsy.com/documentation/essentials/authentication

const ETSY_CLIENT_ID  = process.env.ETSY_CLIENT_ID!;
const APP_URL         = process.env.NEXT_PUBLIC_APP_URL || 'https://pmmy.com';
const REDIRECT_URI    = `${APP_URL}/api/etsy/callback`;
const SCOPES          = 'listings_r listings_w shops_r transactions_r';

function base64url(buf: Uint8Array): string {
  return Buffer.from(buf)
    .toString('base64')
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

async function generatePKCE() {
  const verifier  = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const digest    = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const challenge = base64url(new Uint8Array(digest));
  return { verifier, challenge };
}

export async function GET(_request: NextRequest) {
  if (!ETSY_CLIENT_ID) {
    return NextResponse.json({ error: 'ETSY_CLIENT_ID not configured' }, { status: 500 });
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

  const { verifier, challenge } = await generatePKCE();
  const state = crypto.randomUUID();

  // Store verifier + state in cookies (short-lived, HTTP-only)
  const response = NextResponse.redirect(
    `https://www.etsy.com/oauth/connect?` + new URLSearchParams({
      response_type:         'code',
      redirect_uri:          REDIRECT_URI,
      scope:                 SCOPES,
      client_id:             ETSY_CLIENT_ID,
      state,
      code_challenge:        challenge,
      code_challenge_method: 'S256',
    }),
  );

  response.cookies.set('etsy_pkce_verifier', verifier, {
    httpOnly: true, secure: true, sameSite: 'lax', maxAge: 600,
  });
  response.cookies.set('etsy_oauth_state', state, {
    httpOnly: true, secure: true, sameSite: 'lax', maxAge: 600,
  });

  return response;
}
