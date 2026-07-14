import { NextRequest, NextResponse } from 'next/server';
import { resolveVendor, serviceClient, parseBody, ok, err, applyRateLimit } from '@/lib/api-helpers';
import { CouponGenerateSchema } from '@/lib/schemas';

function makeCode(hint = '', prefix = ''): string {
  const ini = hint.trim()
    ? hint.trim().split(/\s+/).map((w: string) => w[0] ?? '').join('').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3).padEnd(2, 'X')
    : 'PM';
  const tag = prefix ? prefix.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) : ini;
  const rand = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `PMMY-${tag}${rand}`;
}

/** POST /api/coupons/generate — create a unique coupon code for the authenticated vendor */
export async function POST(req: NextRequest) {
  const limited = applyRateLimit(req, 'coupons:generate', { limit: 30, windowSec: 60 });
  if (limited) return limited;

  const v = await resolveVendor(req);
  if (v instanceof NextResponse) return v;

  const parsed = await parseBody(req, CouponGenerateSchema);
  if (parsed instanceof NextResponse) return parsed;

  const db = serviceClient();

  // Pull business_name if not provided
  let hint = parsed.data.business_name ?? '';
  if (!hint) {
    const { data: vendor } = await db.from('vendors').select('business_name').eq('id', v.vendorId).single();
    hint = vendor?.business_name ?? '';
  }

  // Generate and ensure uniqueness (up to 5 attempts)
  for (let i = 0; i < 5; i++) {
    const code = makeCode(hint, parsed.data.prefix);
    const { count } = await db.from('deals').select('id', { count: 'exact', head: true }).eq('coupon_code', code);
    if ((count ?? 0) === 0) {
      return ok({ coupon_code: code });
    }
  }

  return err('Could not generate a unique code — try again', 409);
}
