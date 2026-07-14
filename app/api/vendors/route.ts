import { NextRequest, NextResponse } from 'next/server';
import { resolveVendor, serviceClient, parseBody, ok, err, applyRateLimit } from '@/lib/api-helpers';
import { VendorPatchSchema } from '@/lib/schemas';

/** GET /api/vendors — current vendor's profile */
export async function GET(req: NextRequest) {
  const v = await resolveVendor(req);
  if (v instanceof NextResponse) return v;

  const { data, error } = await serviceClient()
    .from('vendors')
    .select(`
      id, email, business_name, category, description, website, phone,
      zip_code, location_lat, location_lng, avatar_url,
      social_instagram, social_facebook, social_tiktok,
      subscription_tier, is_active, email_verified, created_at
    `)
    .eq('id', v.vendorId)
    .single();

  if (error) return err('Database error', 500, error.message);
  return ok({ vendor: data });
}

/** PATCH /api/vendors — update vendor profile fields */
export async function PATCH(req: NextRequest) {
  const limited = applyRateLimit(req, 'vendor:patch', { limit: 20, windowSec: 60 });
  if (limited) return limited;

  const v = await resolveVendor(req);
  if (v instanceof NextResponse) return v;

  const parsed = await parseBody(req, VendorPatchSchema);
  if (parsed instanceof NextResponse) return parsed;

  const { data, error } = await serviceClient()
    .from('vendors')
    .update(parsed.data)
    .eq('id', v.vendorId)
    .select('id, business_name, category, subscription_tier')
    .single();

  if (error) return err('Database error', 500, error.message);
  return ok({ vendor: data });
}
