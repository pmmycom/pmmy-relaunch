import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';

const serviceSupabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

function dateFrom(range: string): Date {
  const now = new Date();
  const days: Record<string, number> = { '7d': 7, '30d': 30, '90d': 90, 'all': 3650 };
  return new Date(now.getTime() - (days[range] ?? 30) * 24 * 60 * 60 * 1000);
}

function makeLabels(from: Date, to: Date): string[] {
  const labels: string[] = [];
  const cur = new Date(from);
  while (cur <= to) {
    labels.push(`${cur.getMonth() + 1}/${cur.getDate()}`);
    cur.setDate(cur.getDate() + 1);
  }
  return labels;
}

export async function GET(request: NextRequest) {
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
    .select('id, subscription_tier')
    .eq('user_id', session.user.id)
    .single();

  if (!vendor) return NextResponse.json({ error: 'Vendor not found' }, { status: 404 });

  const range = request.nextUrl.searchParams.get('range') || '30d';
  const from  = dateFrom(range);
  const now   = new Date();

  // Fetch vendor's deals
  const { data: deals } = await serviceSupabase
    .from('deals')
    .select('id, title, views, redemptions, is_active, created_at, category')
    .eq('vendor_id', vendor.id);

  // Fetch redemptions in period
  const dealIds = (deals ?? []).map(d => d.id);
  const { data: redemptions } = dealIds.length > 0
    ? await serviceSupabase
        .from('coupon_redemptions')
        .select('id, deal_id, method, redeemed_at, created_at')
        .in('deal_id', dealIds)
        .gte('created_at', from.toISOString())
    : { data: [] };

  const allRedemptions = redemptions ?? [];
  const allDeals       = deals ?? [];

  // ── Time series ────────────────────────────────────────────────
  const labels = makeLabels(from, now);
  const redemptionsByDay: Record<string, number> = {};
  labels.forEach(l => { redemptionsByDay[l] = 0; });
  allRedemptions.forEach(r => {
    const d = new Date(r.redeemed_at || r.created_at);
    const key = `${d.getMonth() + 1}/${d.getDate()}`;
    if (key in redemptionsByDay) redemptionsByDay[key]++;
  });

  // ── Redemptions by hour ────────────────────────────────────────
  const byHour = Array(24).fill(0);
  allRedemptions.forEach(r => {
    const h = new Date(r.redeemed_at || r.created_at).getHours();
    byHour[h]++;
  });

  // ── Top deals ─────────────────────────────────────────────────
  const topDeals = [...allDeals]
    .sort((a, b) => (b.redemptions || 0) - (a.redemptions || 0))
    .slice(0, 5)
    .map(d => ({
      id:          d.id,
      title:       d.title,
      views:       d.views || 0,
      redemptions: d.redemptions || 0,
      ctr:         d.views > 0 ? ((d.redemptions / d.views) * 100).toFixed(1) + '%' : '0%',
      isActive:    d.is_active,
    }));

  // ── Traffic sources (method breakdown) ────────────────────────
  const byMethod = { qr: 0, link: 0 };
  allRedemptions.forEach(r => { if (r.method === 'qr') byMethod.qr++; else byMethod.link++; });

  // ── Summary KPIs ──────────────────────────────────────────────
  const totalViews       = allDeals.reduce((s, d) => s + (d.views || 0), 0);
  const totalRedemptions = allDeals.reduce((s, d) => s + (d.redemptions || 0), 0);
  const totalDeals       = allDeals.length;
  const activeDeals      = allDeals.filter(d => d.is_active).length;
  const periodRedemptions = allRedemptions.length;

  return NextResponse.json({
    range,
    kpis: { totalViews, totalRedemptions, totalDeals, activeDeals, periodRedemptions },
    traffic: {
      labels,
      byDay: labels.map(l => redemptionsByDay[l] ?? 0),
    },
    byHour,
    byMethod,
    topDeals,
    plan: vendor.subscription_tier,
  });
}
