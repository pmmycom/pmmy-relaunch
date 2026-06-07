import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';

const serviceSupabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

export async function POST(_request: NextRequest) {
  const cookieStore = await cookies();
  const supabase = createServerClient(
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

  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: vendor } = await serviceSupabase
    .from('vendors').select('id').eq('user_id', session.user.id).single();
  if (!vendor) return NextResponse.json({ error: 'Vendor not found' }, { status: 404 });

  // Clear all Shopify fields from the vendor row
  await serviceSupabase.from('vendors').update({
    shopify_domain:       null,
    shopify_shop_name:    null,
    shopify_access_token: null,
    shopify_scope:        null,
  }).eq('id', vendor.id);

  // Also clear cached products and discounts
  await serviceSupabase.from('shopify_products').delete().eq('vendor_id', vendor.id);
  await serviceSupabase.from('shopify_discounts').delete().eq('vendor_id', vendor.id);

  return NextResponse.json({ ok: true });
}
