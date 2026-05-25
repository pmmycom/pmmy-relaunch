import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://pmmy.com';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  const { code: rawCode } = await context.params;
  const code = rawCode.toUpperCase();
  const via  = request.nextUrl.searchParams.get('via') ?? 'link'; // 'qr' | 'link'

  const { data: deal } = await supabase
    .from('deals')
    .select(`
      id, title, is_active, expires_at, vendor_id, destination_url,
      vendors ( website, etsy_shop_id, etsy_shop_name )
    `)
    .eq('coupon_code', code)
    .single();

  if (!deal) {
    return NextResponse.redirect(new URL(BASE_URL));
  }

  const expired = deal.expires_at && new Date(deal.expires_at) < new Date();
  if (!deal.is_active || expired) {
    return NextResponse.redirect(new URL(`${BASE_URL}/expired?code=${code}`));
  }

  // ── Log redemption (non-blocking) ────────────────────────────────
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim()
    ?? request.headers.get('x-real-ip')
    ?? null;

  // Log redemption + increment counter (fire-and-forget, does not block redirect)
  void (async () => {
    try {
      await supabase.from('coupon_redemptions').insert({
        deal_id:     deal.id,
        vendor_id:   deal.vendor_id,
        token:       crypto.randomUUID(),
        method:      via === 'qr' ? 'qr' : 'link',
        consumer_ip: ip,
        user_agent:  request.headers.get('user-agent'),
        redeemed_at: new Date().toISOString(),
      });
      await supabase.rpc('increment_deal_redemptions', { deal_id: deal.id });
    } catch { /* non-critical */ }
  })();

  // ── Resolve redirect destination ──────────────────────────────────
  // Priority: deal.destination_url → vendor website → etsy shop → /deals
  const vendor  = deal.vendors as { website?: string; etsy_shop_id?: string; etsy_shop_name?: string } | null;

  const ensureProtocol = (url: string) =>
    /^https?:\/\//i.test(url) ? url : `https://${url}`;

  const rawDest = deal.destination_url
    || vendor?.website
    || (vendor?.etsy_shop_id ? `https://www.etsy.com/shop/${vendor.etsy_shop_name || vendor.etsy_shop_id}` : null)
    || null;

  let dest: URL;
  try {
    dest = new URL(rawDest ? ensureProtocol(rawDest) : `${BASE_URL}/deals`);
  } catch {
    dest = new URL(`${BASE_URL}/deals`);
  }

  return NextResponse.redirect(dest);
}
