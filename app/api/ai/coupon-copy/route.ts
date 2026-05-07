import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';

const FALLBACKS: Record<string, { color_primary: string; color_accent: string }> = {
  restaurant: { color_primary: '#C0392B', color_accent: '#E74C3C' },
  retail:     { color_primary: '#4C1D95', color_accent: '#7C3AED' },
  service:    { color_primary: '#1E3A8A', color_accent: '#3B82F6' },
  grocery:    { color_primary: '#15803D', color_accent: '#22C55E' },
};

export async function POST(request: NextRequest) {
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

  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json(fallback);
  }

  try {
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content:
            'You are a professional copywriter for local small business coupons.\nReturn ONLY valid JSON. No preamble, no markdown fences.',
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

    const raw = completion.choices[0]?.message?.content?.trim() ?? '';
    const copy = JSON.parse(raw);

    // Validate required fields exist
    const result = {
      headline:      String(copy.headline      ?? fallback.headline),
      tagline:       String(copy.tagline       ?? fallback.tagline),
      cta:           String(copy.cta           ?? fallback.cta),
      color_primary: /^#[0-9a-fA-F]{6}$/.test(copy.color_primary) ? copy.color_primary : fb.color_primary,
      color_accent:  /^#[0-9a-fA-F]{6}$/.test(copy.color_accent)  ? copy.color_accent  : fb.color_accent,
      badge_text:    String(copy.badge_text    ?? fallback.badge_text),
    };

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(fallback);
  }
}
