import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';

const API_VERSION = process.env.SHOPIFY_API_VERSION || '2024-01';

const serviceSupabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

async function shopifyGet(shop: string, token: string, path: string) {
  const res = await fetch(`https://${shop}/admin/api/${API_VERSION}/${path}`, {
    headers: { 'X-Shopify-Access-Token': token, 'Content-Type': 'application/json' },
  });
  if (!res.ok) throw new Error(`Shopify API error ${res.status}: ${path}`);
  return res.json();
}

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
    .from('vendors')
    .select('id, shopify_domain, shopify_access_token')
    .eq('user_id', session.user.id)
    .single();

  if (!vendor?.shopify_access_token || !vendor?.shopify_domain) {
    return NextResponse.json({ error: 'Shopify not connected' }, { status: 400 });
  }

  const shop  = vendor.shopify_domain;
  const token = vendor.shopify_access_token;

  // ── Sync products ─────────────────────────────────────────────────
  interface ShopifyVariant { price: string; }
  interface ShopifyImage   { src: string; }
  interface ShopifyProduct {
    id: number; title: string; body_html: string; product_type: string;
    handle: string; status: string; tags: string;
    images: ShopifyImage[]; variants: ShopifyVariant[];
  }

  let productsSynced = 0;
  try {
    const { products } = await shopifyGet(shop, token, 'products.json?limit=250&status=active&fields=id,title,body_html,product_type,handle,status,tags,images,variants');
    const productRows = (products as ShopifyProduct[]).map(p => {
      const prices = p.variants.map((v) => parseFloat(v.price)).filter(Boolean);
      return {
        vendor_id:          vendor.id,
        shopify_product_id: p.id,
        title:              p.title,
        body_html:          p.body_html ?? null,
        product_type:       p.product_type ?? null,
        handle:             p.handle ?? null,
        status:             p.status ?? 'active',
        image_url:          p.images?.[0]?.src ?? null,
        price_min:          prices.length ? Math.min(...prices) : null,
        price_max:          prices.length ? Math.max(...prices) : null,
        variants_count:     p.variants.length,
        tags:               p.tags ? p.tags.split(',').map((t: string) => t.trim()).filter(Boolean) : [],
        // Flag products with no sales traction for coupon targeting
        flag_for_coupon:    false,
        synced_at:          new Date().toISOString(),
      };
    });

    if (productRows.length) {
      await serviceSupabase
        .from('shopify_products')
        .upsert(productRows, { onConflict: 'vendor_id,shopify_product_id' });
      productsSynced = productRows.length;
    }
  } catch (err) {
    console.error('[Shopify sync] Products error:', err);
  }

  // ── Sync discount codes ───────────────────────────────────────────
  let discountsSynced = 0;
  try {
    const { price_rules } = await shopifyGet(shop, token, 'price_rules.json?limit=250');

    interface PriceRule {
      id: number; value_type: string; value: string; usage_count: number;
      usage_limit: number | null; starts_at: string | null; ends_at: string | null;
    }

    const discountRows: object[] = [];
    for (const rule of (price_rules as PriceRule[]).slice(0, 50)) {
      try {
        const { discount_codes } = await shopifyGet(shop, token, `price_rules/${rule.id}/discount_codes.json?limit=5`);
        const firstCode = discount_codes?.[0]?.code ?? null;
        if (firstCode) {
          discountRows.push({
            vendor_id:     vendor.id,
            price_rule_id: rule.id,
            discount_code: firstCode,
            value_type:    rule.value_type,
            value:         Math.abs(parseFloat(rule.value)),
            usage_count:   rule.usage_count ?? 0,
            usage_limit:   rule.usage_limit ?? null,
            starts_at:     rule.starts_at ?? null,
            ends_at:       rule.ends_at ?? null,
            synced_at:     new Date().toISOString(),
          });
        }
      } catch { /* skip individual rule errors */ }
    }

    if (discountRows.length) {
      await serviceSupabase
        .from('shopify_discounts')
        .upsert(discountRows, { onConflict: 'vendor_id,price_rule_id' });
      discountsSynced = discountRows.length;
    }
  } catch (err) {
    console.error('[Shopify sync] Discounts error:', err);
  }

  return NextResponse.json({
    products_synced:  productsSynced,
    discounts_synced: discountsSynced,
    shop,
  });
}

// GET: return cached products + discounts for dashboard display
export async function GET(_request: NextRequest) {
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

  const [{ data: products }, { data: discounts }] = await Promise.all([
    serviceSupabase.from('shopify_products').select('*').eq('vendor_id', vendor.id).order('title').limit(100),
    serviceSupabase.from('shopify_discounts').select('*').eq('vendor_id', vendor.id).order('synced_at', { ascending: false }).limit(50),
  ]);

  return NextResponse.json({ products: products ?? [], discounts: discounts ?? [] });
}
