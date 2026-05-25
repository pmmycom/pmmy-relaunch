import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

const TIER_ORDER: Record<string, number> = { premium: 0, basic: 1, free: 2 };

// Shape returned by the PostGIS RPC function
interface RpcRow {
  id: string; title: string; description: string | null;
  discount_type: string; discount_value: number; coupon_code: string;
  category: string | null; time_start_hour: number | null; time_end_hour: number | null;
  expires_at: string | null; views: number; redemptions: number;
  coupon_style: string | null; destination_url: string | null; created_at: string;
  vendor_business_name: string | null; vendor_location_lat: number | null;
  vendor_location_lng: number | null; vendor_zip_code: string | null;
  vendor_website: string | null; vendor_etsy_shop_id: string | null;
  vendor_subscription_tier: string | null;
  distance_mi: number | null;
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const q        = searchParams.get('q')?.trim() || '';
  const category = searchParams.get('category') || '';
  const lat      = parseFloat(searchParams.get('lat') || '');
  const lng      = parseFloat(searchParams.get('lng') || '');
  const radius   = parseFloat(searchParams.get('radius') || '25');

  // ── PostGIS path: location provided ──────────────────────────────
  if (!isNaN(lat) && !isNaN(lng)) {
    const { data, error } = await supabase.rpc('get_nearby_deals', {
      lat,
      lng,
      radius_miles: isNaN(radius) ? 25 : radius,
      search_query: q,
      deal_category: category === 'all' ? '' : category,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const deals = (data as RpcRow[] ?? []).map(row => ({
      id:            row.id,
      title:         row.title,
      description:   row.description,
      discount_type: row.discount_type as 'percent' | 'fixed' | 'bogo' | 'free_item',
      discount_value: row.discount_value,
      coupon_code:   row.coupon_code,
      category:      row.category,
      time_start_hour: row.time_start_hour,
      time_end_hour:   row.time_end_hour,
      expires_at:    row.expires_at,
      views:         row.views,
      redemptions:   row.redemptions,
      coupon_style:  row.coupon_style,
      destination_url: row.destination_url,
      created_at:    row.created_at,
      _distanceMi:   row.distance_mi,
      vendors: row.vendor_business_name ? {
        business_name:     row.vendor_business_name,
        location_lat:      row.vendor_location_lat,
        location_lng:      row.vendor_location_lng,
        zip_code:          row.vendor_zip_code,
        website:           row.vendor_website,
        etsy_shop_id:      row.vendor_etsy_shop_id,
        subscription_tier: row.vendor_subscription_tier,
      } : null,
    }));

    return NextResponse.json({ deals }, {
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  // ── Standard path: no location ───────────────────────────────────
  let query = supabase
    .from('deals')
    .select(`
      id, title, description, discount_type, discount_value, coupon_code,
      category, time_start_hour, time_end_hour, expires_at, views, redemptions,
      coupon_style, destination_url, created_at,
      vendors (business_name, location_lat, location_lng, zip_code, website, etsy_shop_id, subscription_tier)
    `)
    .eq('is_active', true)
    .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
    .order('created_at', { ascending: false })
    .limit(120);

  if (category && category !== 'all') {
    query = query.eq('category', category);
  }
  if (q) {
    query = query.ilike('title', `%${q}%`);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Sort: Premium → Basic → Free, then newest within each tier
  const sorted = (data ?? []).sort((a, b) => {
    const ta = TIER_ORDER[(a.vendors as { subscription_tier?: string } | null)?.subscription_tier ?? 'free'] ?? 2;
    const tb = TIER_ORDER[(b.vendors as { subscription_tier?: string } | null)?.subscription_tier ?? 'free'] ?? 2;
    return ta !== tb ? ta - tb : new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  return NextResponse.json({ deals: sorted }, {
    headers: { 'Cache-Control': 'no-store' },
  });
}
