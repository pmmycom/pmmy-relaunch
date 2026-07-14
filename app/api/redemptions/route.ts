import { NextRequest, NextResponse } from 'next/server';
import { resolveVendor, serviceClient, parseBody, ok, err, applyRateLimit } from '@/lib/api-helpers';
import { RedemptionPostSchema } from '@/lib/schemas';

/** GET /api/redemptions?deal_id=&range=30d — vendor's redemptions */
export async function GET(req: NextRequest) {
  const v = await resolveVendor(req);
  if (v instanceof NextResponse) return v;

  const dealId = req.nextUrl.searchParams.get('deal_id');
  const range  = req.nextUrl.searchParams.get('range') ?? '30d';
  const days: Record<string, number> = { '7d': 7, '30d': 30, '90d': 90, 'all': 3650 };
  const from   = new Date(Date.now() - (days[range] ?? 30) * 86400_000).toISOString();

  const db = serviceClient();

  // Verify the deal belongs to this vendor when a specific deal is requested
  if (dealId) {
    const { data: deal } = await db.from('deals').select('id, vendor_id').eq('id', dealId).single();
    if (!deal) return err('Deal not found', 404);
    if (deal.vendor_id !== v.vendorId) return err('Forbidden', 403);
  }

  // Get all deal IDs for this vendor when no specific deal requested
  let query = db
    .from('coupon_redemptions')
    .select('id, deal_id, method, redeemed_at, consumer_ip, user_agent, token')
    .gte('created_at', from)
    .order('redeemed_at', { ascending: false })
    .limit(500);

  if (dealId) {
    query = query.eq('deal_id', dealId);
  } else {
    // Filter by vendor_id column directly
    query = query.eq('vendor_id', v.vendorId);
  }

  const { data, error } = await query;
  if (error) return err('Database error', 500, error.message);

  return ok({
    redemptions: (data ?? []).map(r => ({
      id:          r.id,
      deal_id:     r.deal_id,
      method:      r.method,
      redeemed_at: r.redeemed_at,
    })),
    total: (data ?? []).length,
  });
}

/** POST /api/redemptions — record a manual/API redemption */
export async function POST(req: NextRequest) {
  const limited = applyRateLimit(req, 'redemptions:post', { limit: 60, windowSec: 60 });
  if (limited) return limited;

  const parsed = await parseBody(req, RedemptionPostSchema);
  if (parsed instanceof NextResponse) return parsed;

  const db = serviceClient();

  const { data: deal } = await db
    .from('deals')
    .select('id, vendor_id, is_active, expires_at')
    .eq('coupon_code', parsed.data.coupon_code.toUpperCase())
    .single();

  if (!deal) return err('Coupon code not found', 404);
  if (!deal.is_active) return err('This deal is no longer active', 410);
  if (deal.expires_at && new Date(deal.expires_at) < new Date()) return err('This deal has expired', 410);

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? null;

  const { data: redemption, error } = await db
    .from('coupon_redemptions')
    .insert({
      deal_id:     deal.id,
      vendor_id:   deal.vendor_id,
      token:       crypto.randomUUID(),
      method:      parsed.data.method,
      consumer_ip: ip,
      user_agent:  parsed.data.user_agent ?? req.headers.get('user-agent'),
      redeemed_at: new Date().toISOString(),
    })
    .select('id, token, redeemed_at')
    .single();

  if (error) return err('Database error', 500, error.message);

  // Increment counter (non-blocking)
  void db.rpc('increment_deal_redemptions', { deal_id: deal.id });

  return ok({ redemption }, 201);
}
