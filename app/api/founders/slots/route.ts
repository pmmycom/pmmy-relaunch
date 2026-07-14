import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase';

const TOTAL_SLOTS = 25;

export async function GET() {
  try {
    const supabase = getSupabaseServiceClient();

    const { data, error } = await supabase
      .from('founding_vendor_applications')
      .select('shop_name, created_at')
      .eq('status', 'approved')
      .order('created_at', { ascending: true });

    if (error) throw error;

    const claimed = data ?? [];
    const open = TOTAL_SLOTS - claimed.length;

    return NextResponse.json({
      total: TOTAL_SLOTS,
      claimed: claimed.length,
      open: Math.max(0, open),
      shops: claimed.map((r, i) => ({ slot: i + 1, shop_name: r.shop_name })),
    });
  } catch (error) {
    console.error('[founders/slots] error:', error);
    return NextResponse.json(
      { total: TOTAL_SLOTS, claimed: 0, open: TOTAL_SLOTS, shops: [] },
      { status: 200 }
    );
  }
}
