import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import jwt from 'jsonwebtoken';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

const JWT_SECRET = process.env.JWT_SECRET || 'change-in-production';

function verifyAdmin(request: NextRequest): boolean {
  const token = request.cookies.get('pmmy-admin-session')?.value;
  if (!token) return false;
  try {
    const payload = jwt.verify(token, JWT_SECRET) as { role?: string };
    return payload.role === 'admin';
  } catch {
    return false;
  }
}

function dateFrom(range: string): Date {
  const now = new Date();
  const days: Record<string, number> = { '7d': 7, '30d': 30, '90d': 90, '1y': 365 };
  const d = days[range] ?? 30;
  return new Date(now.getTime() - d * 24 * 60 * 60 * 1000);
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
  if (!verifyAdmin(request)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const range = request.nextUrl.searchParams.get('range') || '30d';
  const from  = dateFrom(range);
  const now   = new Date();

  const liveWindow = new Date(now.getTime() - 30 * 60 * 1000); // 30 min ago

  // ── Parallel queries ──────────────────────────────────────────
  const [
    { data: vendors },
    { data: deals },
    { data: redemptions },
    { data: recentDeals },
    { data: recentVendors },
    { data: recentRedemptions },
    { data: siteVisits },
    { data: liveVisitRows },
  ] = await Promise.all([
    supabase.from('vendors').select('id, subscription_tier, is_active, created_at, business_name, category, location_lat, location_lng'),
    supabase.from('deals').select('id, title, category, views, redemptions, is_active, created_at, vendor_id, coupon_code, expires_at, vendors(business_name)'),
    supabase.from('coupon_redemptions').select('id, deal_id, vendor_id, method, redeemed_at, created_at').gte('created_at', from.toISOString()),
    supabase.from('deals').select('id, title, created_at, vendor_id, category, vendors(business_name)').order('created_at', { ascending: false }).limit(50),
    supabase.from('vendors').select('id, business_name, created_at, subscription_tier').order('created_at', { ascending: false }).limit(30),
    supabase.from('coupon_redemptions').select('id, deal_id, method, redeemed_at, deals(title, vendors(business_name))').order('redeemed_at', { ascending: false }).limit(30),
    supabase.from('site_visits').select('session_id, visited_at').gte('visited_at', from.toISOString()),
    supabase.from('site_visits').select('session_id').gte('visited_at', liveWindow.toISOString()),
  ]);

  const allVendors     = vendors ?? [];
  const allDeals       = deals ?? [];
  const allRedemptions = redemptions ?? [];
  const allVisits      = siteVisits ?? [];

  // Live visitors = distinct sessions active in last 30 min
  const liveVisitors = new Set((liveVisitRows ?? []).map(r => r.session_id).filter(Boolean)).size;

  // ── Overview KPIs ─────────────────────────────────────────────
  const activeVendors = allVendors.filter(v => v.is_active).length;
  const activeDeals   = allDeals.filter(d => d.is_active).length;
  const totalViews    = allDeals.reduce((s, d) => s + (d.views || 0), 0);
  const totalRedemptions = allDeals.reduce((s, d) => s + (d.redemptions || 0), 0);

  // Revenue by tier
  const tierCounts = { free: 0, basic: 0, premium: 0 };
  allVendors.forEach(v => { if (v.subscription_tier in tierCounts) tierCounts[v.subscription_tier as keyof typeof tierCounts]++; });
  const mrr = tierCounts.basic * 10 + tierCounts.premium * 20;

  // ── Time-series: redemptions by day ──────────────────────────
  const labels = makeLabels(from, now);
  const redemptionsByDay: Record<string, number> = {};
  labels.forEach(l => { redemptionsByDay[l] = 0; });
  allRedemptions.forEach(r => {
    const d = new Date(r.redeemed_at || r.created_at);
    const key = `${d.getMonth() + 1}/${d.getDate()}`;
    if (key in redemptionsByDay) redemptionsByDay[key]++;
  });

  // ── Redemptions by hour (all time) ───────────────────────────
  const byHour = Array(24).fill(0);
  allRedemptions.forEach(r => {
    const h = new Date(r.redeemed_at || r.created_at).getHours();
    byHour[h]++;
  });

  // ── Deal performance ─────────────────────────────────────────
  const topDeals = [...allDeals]
    .sort((a, b) => (b.redemptions || 0) - (a.redemptions || 0))
    .slice(0, 10)
    .map(d => ({
      id:          d.id,
      title:       d.title,
      vendor:      (d.vendors as { business_name?: string } | null)?.business_name ?? '—',
      views:       d.views || 0,
      redemptions: d.redemptions || 0,
      ctr:         d.views > 0 ? ((d.redemptions / d.views) * 100).toFixed(1) + '%' : '0%',
      category:    d.category,
      isActive:    d.is_active,
    }));

  // Deals by category
  const byCategory: Record<string, number> = {};
  allDeals.forEach(d => { const c = d.category || 'other'; byCategory[c] = (byCategory[c] || 0) + 1; });

  // ── Redemptions: by method ────────────────────────────────────
  const byMethod = { qr: 0, link: 0 };
  allRedemptions.forEach(r => { if (r.method === 'qr') byMethod.qr++; else byMethod.link++; });

  // ── Vendors list ─────────────────────────────────────────────
  const vendorList = allVendors.map(v => ({
    id:          v.id,
    name:        v.business_name,
    category:    v.category ?? '',
    tier:        v.subscription_tier,
    deals:       allDeals.filter(d => d.vendor_id === v.id).length,
    redemptions: allDeals.filter(d => d.vendor_id === v.id).reduce((s, d) => s + (d.redemptions || 0), 0),
    joinedAt:    v.created_at,
    active:      v.is_active,
  }));

  // ── Activity log ─────────────────────────────────────────────
  const activity = [
    ...(recentDeals ?? []).map(d => ({
      type: 'deal_created',
      time: d.created_at,
      label: `New deal: "${d.title}"`,
      sub:   (d.vendors as { business_name?: string } | null)?.business_name ?? '',
      icon: '🏷️',
    })),
    ...(recentVendors ?? []).map(v => ({
      type: 'vendor_joined',
      time: v.created_at,
      label: `New vendor: ${v.business_name}`,
      sub:   v.subscription_tier,
      icon: '🏪',
    })),
    ...(recentRedemptions ?? []).map(r => {
      const deal = r.deals as { title?: string; vendors?: { business_name?: string } } | null;
      return {
        type: 'redemption',
        time: r.redeemed_at,
        label: `Coupon redeemed${deal?.title ? `: "${deal.title}"` : ''}`,
        sub: deal?.vendors?.business_name ?? '',
        icon: r.method === 'qr' ? '📷' : '🔗',
      };
    }),
  ]
    .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
    .slice(0, 60);

  // ── Vendors by day (signups) ──────────────────────────────────
  const vendorSignupsByDay: Record<string, number> = {};
  labels.forEach(l => { vendorSignupsByDay[l] = 0; });
  allVendors.forEach(v => {
    const d = new Date(v.created_at);
    const key = `${d.getMonth() + 1}/${d.getDate()}`;
    if (key in vendorSignupsByDay) vendorSignupsByDay[key]++;
  });

  // ── Site visits by day ────────────────────────────────────────
  const visitsByDay: Record<string, number> = {};
  labels.forEach(l => { visitsByDay[l] = 0; });
  allVisits.forEach(v => {
    const d = new Date(v.visited_at);
    const key = `${d.getMonth() + 1}/${d.getDate()}`;
    if (key in visitsByDay) visitsByDay[key]++;
  });
  const totalVisits = allVisits.length;

  return NextResponse.json({
    range,
    generatedAt: now.toISOString(),
    overview: {
      activeVendors,
      activeDeals,
      totalViews,
      totalRedemptions,
      mrr,
      tierCounts,
      liveVisitors,
      totalVisits,
    },
    traffic: {
      labels,
      redemptionsByDay: labels.map(l => redemptionsByDay[l] ?? 0),
      vendorSignupsByDay: labels.map(l => vendorSignupsByDay[l] ?? 0),
      visitsByDay: labels.map(l => visitsByDay[l] ?? 0),
    },
    revenue: {
      mrr,
      tierCounts,
      tierBreakdown: [
        { tier: 'Free',    count: tierCounts.free,    revenue: 0 },
        { tier: 'Basic',   count: tierCounts.basic,   revenue: tierCounts.basic * 10 },
        { tier: 'Premium', count: tierCounts.premium, revenue: tierCounts.premium * 20 },
      ],
    },
    deals: {
      topDeals,
      byCategory,
      totalActive: activeDeals,
      totalAll: allDeals.length,
    },
    vendors: {
      list: vendorList,
      total: allVendors.length,
      active: activeVendors,
      tierCounts,
    },
    redemptions: {
      total: allRedemptions.length,
      byHour,
      byMethod,
      labels,
      byDay: labels.map(l => redemptionsByDay[l] ?? 0),
      recent: allRedemptions.slice(0, 30).map(r => ({
        id:      r.id,
        method:  r.method,
        dealId:  r.deal_id,
        time:    r.redeemed_at,
      })),
    },
    activity,
  });
}
