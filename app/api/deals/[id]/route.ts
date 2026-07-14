import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { createClient } from '@supabase/supabase-js';
import { applyRateLimit } from '@/lib/api-helpers';

const serviceSupabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

interface PatchPayload {
  title?:          string;
  description?:    string | null;
  discount_type?:  'percent' | 'fixed' | 'bogo' | 'free_item';
  discount_value?: number;
  category?:       string | null;
  time_start_hour?: number | null;
  time_end_hour?:  number | null;
  expires_at?:     string | null;
  is_active?:      boolean;
  coupon_style?:   string;
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;

  const cookieStore = await cookies();
  const supabaseAuth = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (toSet) => {
          toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        },
      },
    },
  );

  const { data: { session } } = await supabaseAuth.auth.getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Resolve vendor_id for this user
  const { data: vendor } = await serviceSupabase
    .from('vendors')
    .select('id')
    .eq('user_id', session.user.id)
    .single();

  if (!vendor) {
    return NextResponse.json({ error: 'Vendor not found' }, { status: 404 });
  }

  // Verify this deal belongs to the vendor (prevents editing other vendors' deals)
  const { data: existing } = await serviceSupabase
    .from('deals')
    .select('id, vendor_id')
    .eq('id', id)
    .single();

  if (!existing) {
    return NextResponse.json({ error: 'Deal not found' }, { status: 404 });
  }
  if (existing.vendor_id !== vendor.id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let body: PatchPayload;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  // Build update payload — only include defined fields
  const update: Record<string, unknown> = {};
  if (body.title          !== undefined) update.title           = body.title?.trim() || null;
  if (body.description    !== undefined) update.description     = body.description?.trim() || null;
  if (body.discount_type  !== undefined) update.discount_type   = body.discount_type;
  if (body.discount_value !== undefined) update.discount_value  = body.discount_value;
  if (body.category       !== undefined) update.category        = body.category;
  if (body.time_start_hour !== undefined) update.time_start_hour = body.time_start_hour;
  if (body.time_end_hour  !== undefined) update.time_end_hour   = body.time_end_hour;
  if (body.expires_at     !== undefined) update.expires_at      = body.expires_at || null;
  if (body.is_active      !== undefined) update.is_active       = body.is_active;
  if (body.coupon_style   !== undefined) update.coupon_style    = body.coupon_style;

  if (Object.keys(update).length === 0) {
    return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
  }

  const { data: deal, error } = await serviceSupabase
    .from('deals')
    .update(update)
    .eq('id', id)
    .select('id, coupon_code, title, is_active')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ deal });
}

/** DELETE /api/deals/[id] — permanently delete a vendor's deal */
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const limited = applyRateLimit(request, 'deals:delete', { limit: 20, windowSec: 60 });
  if (limited) return limited;

  const { id } = await context.params;

  const cookieStore = await cookies();
  const supabaseAuth = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (toSet) => {
          toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        },
      },
    },
  );

  const { data: { session } } = await supabaseAuth.auth.getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: vendor } = await serviceSupabase
    .from('vendors')
    .select('id')
    .eq('user_id', session.user.id)
    .single();
  if (!vendor) return NextResponse.json({ error: 'Vendor not found' }, { status: 404 });

  const { data: existing } = await serviceSupabase
    .from('deals')
    .select('id, vendor_id')
    .eq('id', id)
    .single();
  if (!existing) return NextResponse.json({ error: 'Deal not found' }, { status: 404 });
  if (existing.vendor_id !== vendor.id) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { error } = await serviceSupabase.from('deals').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ success: true });
}
