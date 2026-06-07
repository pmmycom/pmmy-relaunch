import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';

// Use a stable, supported API version
const API_VERSION = process.env.SHOPIFY_API_VERSION || '2024-10';

const serviceSupabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

async function shopifyGet(shop: string, token: string, path: string) {
  const url = `https://${shop}/admin/api/${API_VERSION}/${path}`;
  const res = await fetch(url, {
    headers: { 'X-Shopify-Access-Token': token },
  });
  const body = await res.text();
  if (!res.ok) {
    throw new Error(`Shopify ${res.status} on ${path}: ${body.slice(0, 300)}`);
  }
  return JSON.parse(body);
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
    .select('id, shopify_domain, shopify_access_token, shopify_refresh_token, shopify_token_expires_at')
    .eq('user_id', session.user.id)
    .single();

  if (!vendor?.shopify_access_token || !vendor?.shopify_domain) {
    return NextResponse.json({ error: 'Shopify not connected' }, { status: 400 });
  }

  const shop = vendor.shopify_domain as string;
  let token  = vendor.shopify_access_token as string;

  // Refresh token if expiring within 5 minutes
  if (vendor.shopify_token_expires_at && vendor.shopify_refresh_token) {
    const expiresIn = new Date(vendor.shopify_token_expires_at).getTime() - Date.now();
    if (expiresIn < 5 * 60 * 1000) {
      try {
        const refreshRes = await fetch(`https://${shop}/admin/oauth/access_token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            client_id:     process.env.SHOPIFY_API_KEY,
            client_secret: process.env.SHOPIFY_API_SECRET,
            grant_type:    'refresh_token',
            refresh_token: vendor.shopify_refresh_token,
          }),
        });
        if (refreshRes.ok) {
          const refreshed = await refreshRes.json() as {
            access_token: string; refresh_token?: string; expires_in?: number;
          };
          token = refreshed.access_token;
          await serviceSupabase.from('vendors').update({
            shopify_access_token:     refreshed.access_token,
            shopify_refresh_token:    refreshed.refresh_token ?? vendor.shopify_refresh_token,
            shopify_token_expires_at: refreshed.expires_in
              ? new Date(Date.now() + refreshed.expires_in * 1000).toISOString()
              : null,
          }).eq('id', vendor.id);
        }
      } catch { /* non-critical — proceed with existing token */ }
    }
  }
  const errors: string[] = [];

  // ── Sync products ─────────────────────────────────────────────────
  interface ShopifyVariant { price: string }
  interface ShopifyImage   { src: string }
  interface ShopifyProduct {
    id: number; title: string; body_html: string; product_type: string;
    handle: string; status: string; tags: string;
    images: ShopifyImage[]; variants: ShopifyVariant[];
  }

  let productsSynced = 0;
  let productsFound  = 0;

  try {
    // Fetch all statuses (active + draft) so dev store test products are included
    const data = await shopifyGet(
      shop, token,
      'products.json?limit=250',
    );
    const products: ShopifyProduct[] = data.products ?? [];
    productsFound = products.length;

    if (products.length > 0) {
      const productRows = products.map(p => {
        const prices = (p.variants ?? []).map(v => parseFloat(v.price)).filter(n => !isNaN(n));
        return {
          vendor_id:          vendor.id,
          shopify_product_id: p.id,
          title:              p.title ?? '',
          body_html:          p.body_html ?? null,
          product_type:       p.product_type ?? null,
          handle:             p.handle ?? null,
          status:             p.status ?? 'active',
          image_url:          p.images?.[0]?.src ?? null,
          price_min:          prices.length ? Math.min(...prices) : null,
          price_max:          prices.length ? Math.max(...prices) : null,
          variants_count:     (p.variants ?? []).length,
          tags:               p.tags ? p.tags.split(',').map((t: string) => t.trim()).filter(Boolean) : [],
          flag_for_coupon:    false,
          synced_at:          new Date().toISOString(),
        };
      });

      const { error: upsertError } = await serviceSupabase
        .from('shopify_products')
        .upsert(productRows, { onConflict: 'vendor_id,shopify_product_id' });

      if (upsertError) {
        errors.push(`Products DB error: ${upsertError.message}`);
      } else {
        productsSynced = productRows.length;
      }
    }
  } catch (err) {
    errors.push(`Products fetch error: ${String(err)}`);
  }

  // ── Sync discount codes ───────────────────────────────────────────
  let discountsSynced = 0;
  let priceRulesFound = 0;

  try {
    const data = await shopifyGet(shop, token, 'price_rules.json?limit=250');
    const priceRules = data.price_rules ?? [];
    priceRulesFound = priceRules.length;

    interface PriceRule {
      id: number; value_type: string; value: string; usage_count: number;
      usage_limit: number | null; starts_at: string | null; ends_at: string | null;
    }

    const discountRows: object[] = [];
    for (const rule of (priceRules as PriceRule[]).slice(0, 50)) {
      try {
        const codeData = await shopifyGet(shop, token, `price_rules/${rule.id}/discount_codes.json?limit=5`);
        const firstCode = codeData.discount_codes?.[0]?.code ?? null;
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
      } catch { /* individual rule errors non-critical */ }
    }

    if (discountRows.length > 0) {
      const { error: upsertError } = await serviceSupabase
        .from('shopify_discounts')
        .upsert(discountRows, { onConflict: 'vendor_id,price_rule_id' });

      if (upsertError) {
        errors.push(`Discounts DB error: ${upsertError.message}`);
      } else {
        discountsSynced = discountRows.length;
      }
    }
  } catch (err) {
    errors.push(`Discounts fetch error: ${String(err)}`);
  }

  return NextResponse.json({
    ok:               errors.length === 0,
    products_synced:  productsSynced,
    discounts_synced: discountsSynced,
    products_found:   productsFound,
    price_rules_found: priceRulesFound,
    shop,
    api_version:      API_VERSION,
    errors:           errors.length ? errors : undefined,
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
