import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';

const ETSY_CLIENT_ID = process.env.ETSY_CLIENT_ID!;
const APP_URL        = process.env.NEXT_PUBLIC_APP_URL || 'https://pmmy.com';

const serviceSupabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

// Refresh Etsy access token using refresh token
async function refreshEtsyToken(refreshToken: string): Promise<{
  access_token: string; refresh_token: string; expires_in: number;
} | null> {
  try {
    const res = await fetch('https://api.etsy.com/v3/public/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type:    'refresh_token',
        client_id:     ETSY_CLIENT_ID,
        refresh_token: refreshToken,
      }),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; }
}

export async function POST(_request: NextRequest) {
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
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Load vendor with Etsy tokens
  const { data: vendor } = await serviceSupabase
    .from('vendors')
    .select('id, etsy_shop_id, etsy_access_token, etsy_refresh_token, etsy_token_expires_at')
    .eq('user_id', session.user.id)
    .single();

  if (!vendor?.etsy_access_token) {
    return NextResponse.json({ error: 'Etsy not connected' }, { status: 400 });
  }

  // Refresh token if expiring within 5 minutes
  let accessToken = vendor.etsy_access_token;
  if (vendor.etsy_token_expires_at) {
    const expiresIn = new Date(vendor.etsy_token_expires_at).getTime() - Date.now();
    if (expiresIn < 5 * 60 * 1000) {
      const refreshed = await refreshEtsyToken(vendor.etsy_refresh_token);
      if (refreshed) {
        accessToken = refreshed.access_token;
        await serviceSupabase
          .from('vendors')
          .update({
            etsy_access_token:     refreshed.access_token,
            etsy_refresh_token:    refreshed.refresh_token,
            etsy_token_expires_at: new Date(Date.now() + refreshed.expires_in * 1000).toISOString(),
          })
          .eq('id', vendor.id);
      }
    }
  }

  if (!vendor.etsy_shop_id) {
    return NextResponse.json({ error: 'Etsy shop ID not found' }, { status: 400 });
  }

  // Fetch active listings from Etsy
  const listingsRes = await fetch(
    `https://openapi.etsy.com/v3/application/shops/${vendor.etsy_shop_id}/listings/active?limit=100&sort_on=views&sort_order=desc`,
    {
      headers: {
        'x-api-key':    ETSY_CLIENT_ID,
        Authorization:  `Bearer ${accessToken}`,
      },
    },
  );

  if (!listingsRes.ok) {
    const err = await listingsRes.text();
    return NextResponse.json({ error: `Etsy API error: ${err}` }, { status: 502 });
  }

  const { results: listings } = await listingsRes.json();

  // Flag low-sales items for coupon targeting (views > 100 but num_favorers < 5)
  interface EtsyListing {
    listing_id: number; title: string; description?: string; url?: string;
    price?: { amount: number; divisor: number; currency_code: string };
    views: number; num_favorers: number; quantity: number; tags?: string[];
    images?: unknown[]; state: string;
  }
  const upsertRows = (listings ?? []).map((l: EtsyListing) => ({
    vendor_id:      vendor.id,
    listing_id:     l.listing_id,
    title:          l.title,
    description:    l.description ?? null,
    url:            l.url ?? `https://www.etsy.com/listing/${l.listing_id}`,
    price_amount:   l.price ? (l.price.amount / l.price.divisor) : null,
    price_currency: l.price?.currency_code ?? 'USD',
    views:          l.views ?? 0,
    num_favorers:   l.num_favorers ?? 0,
    quantity:       l.quantity ?? 0,
    tags:           l.tags ?? [],
    images:         l.images ?? [],
    is_active:      l.state === 'active',
    flag_for_coupon: (l.views ?? 0) > 100 && (l.num_favorers ?? 0) < 5,
    synced_at:      new Date().toISOString(),
  }));

  const { error } = await serviceSupabase
    .from('etsy_listings')
    .upsert(upsertRows, { onConflict: 'listing_id' });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const flaggedCount = upsertRows.filter((r: { flag_for_coupon: boolean }) => r.flag_for_coupon).length;

  return NextResponse.json({
    synced: upsertRows.length,
    flagged_for_coupon: flaggedCount,
    shop_url: `https://www.etsy.com/shop/${vendor.etsy_shop_id}`,
  });
}

// GET: return current synced listings for dashboard display
export async function GET(_request: NextRequest) {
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
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: vendor } = await serviceSupabase
    .from('vendors')
    .select('id')
    .eq('user_id', session.user.id)
    .single();

  if (!vendor) return NextResponse.json({ error: 'Vendor not found' }, { status: 404 });

  const { data } = await serviceSupabase
    .from('etsy_listings')
    .select('*')
    .eq('vendor_id', vendor.id)
    .order('views', { ascending: false })
    .limit(50);

  return NextResponse.json({ listings: data ?? [] });
}
