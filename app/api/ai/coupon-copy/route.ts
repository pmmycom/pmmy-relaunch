import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import OpenAI from 'openai';

const serviceSupabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

// Monthly quota per plan
const QUOTA: Record<string, number> = { free: 3, basic: 10, premium: Infinity };

const FALLBACKS: Record<string, { color_primary: string; color_accent: string }> = {
  restaurant: { color_primary: '#C0392B', color_accent: '#E74C3C' },
  retail:     { color_primary: '#4C1D95', color_accent: '#7C3AED' },
  service:    { color_primary: '#1E3A8A', color_accent: '#3B82F6' },
  grocery:    { color_primary: '#15803D', color_accent: '#22C55E' },
};

export async function POST(request: NextRequest) {
  // ── Auth ───────────────────────────────────────────────────────────
  const cookieStore = cookies();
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

  // ── Quota check ────────────────────────────────────────────────────
  const { data: vendor } = await serviceSupabase
    .from('vendors')
    .select('id, subscription_tier, ai_coupon_count_this_month, ai_coupon_reset_at')
    .eq('user_id', session.user.id)
    .single();

  if (!vendor) {
    return NextResponse.json({ error: 'Vendor not found' }, { status: 404 });
  }

  const plan  = (vendor.subscription_tier ?? 'free') as string;
  const quota = QUOTA[plan] ?? 3;

  // Reset counter if we're in a new calendar month
  const today     = new Date();
  const resetDate = vendor.ai_coupon_reset_at ? new Date(vendor.ai_coupon_reset_at) : new Date(0);
  let usedCount   = vendor.ai_coupon_count_this_month ?? 0;

  if (
    today.getFullYear() !== resetDate.getFullYear() ||
    today.getMonth()    !== resetDate.getMonth()
  ) {
    usedCount = 0;
    await serviceSupabase
      .from('vendors')
      .update({ ai_coupon_count_this_month: 0, ai_coupon_reset_at: today.toISOString().slice(0, 10) })
      .eq('id', vendor.id);
  }

  if (usedCount >= quota) {
    return NextResponse.json(
      {
        error: `Monthly AI coupon limit reached (${quota} on ${plan} plan). Upgrade to generate more.`,
        quota,
        used: usedCount,
        upgrade_required: plan !== 'premium',
      },
      { status: 403 },
    );
  }

  // ── Parse body ─────────────────────────────────────────────────────
  const { business_name, category, deal_description, style } = await request.json();

  if (!deal_description?.trim()) {
    return NextResponse.json({ error: 'deal_description is required' }, { status: 400 });
  }

  const fb = FALLBACKS[category] ?? FALLBACKS.restaurant;

  const fallback = {
    headline:      (deal_description as string).slice(0, 40),
    tagline:       `Exclusive offer from ${business_name}`,
    cta:           'Claim Now',
    color_primary: fb.color_primary,
    color_accent:  fb.color_accent,
    badge_text:    (deal_description as string).slice(0, 20).toUpperCase(),
  };

  // ── Generate with OpenAI ───────────────────────────────────────────
  let result = fallback;

  if (process.env.OPENAI_API_KEY) {
    try {
      const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
      const completion = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: 'You are a professional copywriter for local small business coupons.\nReturn ONLY valid JSON. No preamble, no markdown fences.',
          },
          {
            role: 'user',
            content: `Business: ${business_name}
Category: ${category} (restaurant|retail|service|grocery)
Deal: ${deal_description}
Style: ${style} (bold|minimal|playful)

Return: {
  "headline": "short punchy headline (max 6 words)",
  "tagline": "supporting line (max 12 words)",
  "cta": "call to action button text (max 4 words)",
  "color_primary": "#hex",
  "color_accent": "#hex",
  "badge_text": "e.g. 30% OFF or $5 DEAL"
}`,
          },
        ],
        max_tokens: 200,
        temperature: 0.7,
        response_format: { type: 'json_object' },
      });

      const raw  = completion.choices[0]?.message?.content?.trim() ?? '';
      const copy = JSON.parse(raw);
      result = {
        headline:      String(copy.headline      ?? fallback.headline),
        tagline:       String(copy.tagline       ?? fallback.tagline),
        cta:           String(copy.cta           ?? fallback.cta),
        color_primary: /^#[0-9a-fA-F]{6}$/.test(copy.color_primary) ? copy.color_primary : fb.color_primary,
        color_accent:  /^#[0-9a-fA-F]{6}$/.test(copy.color_accent)  ? copy.color_accent  : fb.color_accent,
        badge_text:    String(copy.badge_text    ?? fallback.badge_text),
      };
    } catch {
      result = fallback;
    }
  }

  // ── Increment usage counter ────────────────────────────────────────
  await serviceSupabase
    .from('vendors')
    .update({ ai_coupon_count_this_month: usedCount + 1 })
    .eq('id', vendor.id);

  return NextResponse.json({
    ...result,
    _usage: { used: usedCount + 1, quota, plan },
  });
}
