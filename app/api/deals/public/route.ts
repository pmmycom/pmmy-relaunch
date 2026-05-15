import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const q        = searchParams.get('q')?.trim() || '';
  const category = searchParams.get('category') || '';

  let query = supabase
    .from('deals')
    .select(`
      id,
      title,
      description,
      discount_type,
      discount_value,
      coupon_code,
      category,
      time_start_hour,
      time_end_hour,
      expires_at,
      views,
      redemptions,
      coupon_style,
      destination_url,
      created_at,
      vendors (
        business_name,
        location_lat,
        location_lng,
        zip_code,
        website,
        etsy_shop_id
      )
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

  return NextResponse.json({ deals: data ?? [] }, {
    headers: { 'Cache-Control': 'no-store' },
  });
}
