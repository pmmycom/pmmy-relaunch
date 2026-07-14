import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { createClient } from '@supabase/supabase-js';
import { applyRateLimit } from '@/lib/api-helpers';

// Service role client — bypasses RLS for server-side writes
const serviceSupabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

interface DealPayload {
  title:           string;
  description?:    string | null;
  discount_type:   'percent' | 'fixed' | 'bogo' | 'free_item';
  discount_value:  number;
  coupon_code:     string;
  category?:       string | null;
  time_start_hour?: number | null;
  time_end_hour?:  number | null;
  expires_at?:     string | null;
  is_active?:      boolean;
  source?:         string;
  coupon_style?:   string;
}

function makeCouponCode(bizName: string): string {
  const ini = (bizName || 'MY')
    .trim().split(/\s+/)
    .map((w: string) => w[0] ?? '')
    .join('').toUpperCase()
    .replace(/[^A-Z]/g, '').slice(0, 2).padEnd(2, 'X');
  return `PMMY-${ini}${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
}

/** GET /api/deals — list authenticated vendor's own deals */
export async function GET(request: NextRequest) {
  const cookieStore = await cookies();
  const supabaseAuth = createServerClient(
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
  const { data: { session } } = await supabaseAuth.auth.getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: vendor } = await serviceSupabase
    .from('vendors')
    .select('id')
    .eq('user_id', session.user.id)
    .single();
  if (!vendor) return NextResponse.json({ error: 'Vendor not found' }, { status: 404 });

  const { data: deals, error } = await serviceSupabase
    .from('deals')
    .select('id, title, description, discount_type, discount_value, coupon_code, category, is_active, views, redemptions, expires_at, source, coupon_style, destination_url, created_at')
    .eq('vendor_id', vendor.id)
    .order('created_at', { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ deals: deals ?? [] });
}

export async function POST(request: NextRequest) {
  const limited = applyRateLimit(request, 'deals:create', { limit: 10, windowSec: 60 });
  if (limited) return limited;

  // Authenticate via Supabase session cookie
  const cookieStore = await cookies();
  const supabaseAuth = createServerClient(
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

  const { data: { session } } = await supabaseAuth.auth.getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Resolve vendor + plan
  const { data: vendor } = await serviceSupabase
    .from('vendors')
    .select('id, business_name, subscription_tier')
    .eq('user_id', session.user.id)
    .single();

  if (!vendor) {
    return NextResponse.json({ error: 'Vendor not found' }, { status: 404 });
  }

  // Enforce active deal limit for Free plan
  const plan = (vendor.subscription_tier ?? 'free') as 'free' | 'basic' | 'premium';
  if (plan === 'free') {
    const { count } = await serviceSupabase
      .from('deals')
      .select('id', { count: 'exact', head: true })
      .eq('vendor_id', vendor.id)
      .eq('is_active', true);
    if ((count ?? 0) >= 1) {
      return NextResponse.json(
        { error: 'Free plan allows 1 active deal. Deactivate your current deal or upgrade to Basic.' },
        { status: 403 },
      );
    }
  }

  let body: DealPayload;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  if (!body.title?.trim()) {
    return NextResponse.json({ error: 'title is required' }, { status: 400 });
  }

  // Retry on unique constraint collision (Postgres error 23505)
  let finalCode = body.coupon_code || makeCouponCode(vendor.business_name || '');
  let lastErrorCode: string | undefined;

  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: deal, error } = await serviceSupabase
      .from('deals')
      .insert({
        vendor_id:       vendor.id,
        title:           body.title.trim(),
        description:     body.description?.trim() || null,
        discount_type:   body.discount_type   ?? 'fixed',
        discount_value:  body.discount_value  ?? 0,
        coupon_code:     finalCode,
        category:        body.category        ?? null,
        time_start_hour: body.time_start_hour ?? null,
        time_end_hour:   body.time_end_hour   ?? null,
        expires_at:      body.expires_at || null,
        is_active:       body.is_active       ?? true,
        source:          body.source          ?? 'manual',
        coupon_style:    body.coupon_style    ?? 'bold',
        views:           0,
        redemptions:     0,
      })
      .select('id, coupon_code, is_active, created_at')
      .single();

    if (!error) {
      return NextResponse.json({ deal }, { status: 201 });
    }

    if (error.code === '23505') {
      // Unique constraint on coupon_code — generate a new one and retry
      finalCode = makeCouponCode(vendor.business_name || '');
      lastErrorCode = error.code;
      continue;
    }

    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(
    { error: `Could not generate a unique coupon code after 3 attempts (last: ${lastErrorCode})` },
    { status: 409 },
  );
}
