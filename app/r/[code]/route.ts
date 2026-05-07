import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  const { code: rawCode } = await context.params;
  const code = rawCode.toUpperCase();

  const { data: deal } = await supabase
    .from('deals')
    .select('id, title, is_active, expires_at, vendor_id')
    .eq('coupon_code', code)
    .single();

  if (!deal) {
    return NextResponse.redirect(new URL('https://pmmy.com'));
  }

  const expired = deal.expires_at && new Date(deal.expires_at) < new Date();
  if (!deal.is_active || expired) {
    return NextResponse.redirect(new URL(`https://pmmy.com/expired?code=${code}`));
  }

  // Increment view counter
  try {
    await supabase.rpc('increment_deal_views', { deal_id: deal.id });
  } catch { /* non-critical */ }

  // In the future this redirects to a consumer-facing deal page.
  // For now: redirect to the landing page with code highlighted.
  return NextResponse.redirect(new URL(`https://pmmy.com/deal/${code}`));
}
