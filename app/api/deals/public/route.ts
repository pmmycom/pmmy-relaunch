import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

export async function GET() {
  const { data, error } = await supabase
    .from('deals')
    .select(`
      id,
      title,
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
      created_at,
      vendors (
        business_name,
        location_lat,
        location_lng,
        zip_code
      )
    `)
    .eq('is_active', true)
    .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
    .order('created_at', { ascending: false })
    .limit(60);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ deals: data ?? [] }, {
    headers: { 'Cache-Control': 'no-store' },
  });
}
