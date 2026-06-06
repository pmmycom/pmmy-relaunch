import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';

const SHOPIFY_API_SECRET = process.env.SHOPIFY_API_SECRET!;

const serviceSupabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

// Verify Shopify webhook HMAC-SHA256 signature
async function verifyWebhook(request: NextRequest, rawBody: string): Promise<boolean> {
  const hmacHeader = request.headers.get('x-shopify-hmac-sha256');
  if (!hmacHeader || !SHOPIFY_API_SECRET) return false;
  const digest = crypto.createHmac('sha256', SHOPIFY_API_SECRET).update(rawBody, 'utf8').digest('base64');
  return crypto.timingSafeEqual(Buffer.from(digest), Buffer.from(hmacHeader));
}

interface ShopifyProductPayload {
  id: number; title: string; body_html?: string; product_type?: string;
  handle?: string; status?: string; tags?: string;
  images?: { src: string }[];
  variants?: { price: string }[];
}

export async function POST(request: NextRequest) {
  const rawBody = await request.text();

  if (!await verifyWebhook(request, rawBody)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const topic     = request.headers.get('x-shopify-topic') ?? '';
  const shopDomain = request.headers.get('x-shopify-shop-domain') ?? '';

  // Look up vendor by shop domain
  const { data: vendor } = await serviceSupabase
    .from('vendors')
    .select('id')
    .eq('shopify_domain', shopDomain)
    .single();

  if (!vendor) {
    return NextResponse.json({ ok: true }); // unknown shop — ignore gracefully
  }

  const payload = JSON.parse(rawBody) as ShopifyProductPayload;

  if (topic === 'products/delete') {
    await serviceSupabase
      .from('shopify_products')
      .delete()
      .eq('vendor_id', vendor.id)
      .eq('shopify_product_id', payload.id);

  } else if (topic === 'products/create' || topic === 'products/update') {
    const prices = (payload.variants ?? []).map(v => parseFloat(v.price)).filter(Boolean);
    await serviceSupabase
      .from('shopify_products')
      .upsert({
        vendor_id:          vendor.id,
        shopify_product_id: payload.id,
        title:              payload.title,
        body_html:          payload.body_html ?? null,
        product_type:       payload.product_type ?? null,
        handle:             payload.handle ?? null,
        status:             payload.status ?? 'active',
        image_url:          payload.images?.[0]?.src ?? null,
        price_min:          prices.length ? Math.min(...prices) : null,
        price_max:          prices.length ? Math.max(...prices) : null,
        variants_count:     (payload.variants ?? []).length,
        tags:               payload.tags ? payload.tags.split(',').map((t: string) => t.trim()).filter(Boolean) : [],
        synced_at:          new Date().toISOString(),
      }, { onConflict: 'vendor_id,shopify_product_id' });
  }

  return NextResponse.json({ ok: true });
}
