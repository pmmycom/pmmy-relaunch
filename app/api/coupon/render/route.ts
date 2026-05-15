import { NextRequest, NextResponse } from 'next/server';
import QRCode from 'qrcode';
import sharp from 'sharp';

export const runtime = 'nodejs';
export const maxDuration = 30;

interface RenderBody {
  coupon_code:   string;
  business_name: string;
  offer:         string;
  tagline?:      string;
  grad1?:        string;
  grad2?:        string;
  cat_icon?:     string;
  category?:     string;
  time_range?:   string;
  style?:        'bold' | 'minimal' | 'retro';
}

function esc(s: string) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function trunc(s: string, n: number): string {
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

function offerFontSize(offer: string): number {
  if (offer.length <= 12) return 52;
  if (offer.length <= 18) return 40;
  if (offer.length <= 24) return 32;
  return 26;
}

function extractQr(qrSvg: string): { viewBox: string; inner: string } {
  const vb = (qrSvg.match(/viewBox="([^"]+)"/) ?? [])[1] ?? '0 0 37 37';
  const inner = qrSvg.replace(/<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').trim();
  return { viewBox: vb, inner };
}

const FONT = 'Liberation Sans,Arial,sans-serif';
const MONO = 'Liberation Mono,Courier New,monospace';
const W = 600;
const H = 320;

function buildSvg(body: RenderBody, qrSvg: string): string {
  const {
    coupon_code,
    business_name = 'Your Business',
    offer         = 'Special Deal',
    tagline       = '',
    grad1         = '#0F2E56',
    grad2         = '#1A3F6F',
    category      = 'restaurant',
    time_range    = '',
    style         = 'bold',
  } = body;

  const biz      = esc(trunc(business_name, 34));
  const offerTxt = esc(trunc(offer, 26));
  const tag      = esc(trunc(tagline, 68));
  const code     = esc(coupon_code);
  const catLabel = esc(category.charAt(0).toUpperCase() + category.slice(1));
  const fs       = offerFontSize(offer);
  const { viewBox: qrVB, inner: qrIn } = extractQr(qrSvg);

  // QR box shared: bottom-right corner at (584, 312), 68×68, inset 4px
  const qrX = 504, qrY = 240, qrSz = 68, qrPad = 4;

  if (style === 'minimal') {
    const offerY = 110 + fs;
    const tagY   = offerY + 26;
    return `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${W}" height="${H}" rx="16" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1.5"/>
  <!-- header -->
  <text x="32" y="44" font-family="${FONT}" font-size="10" font-weight="700" fill="#94A3B8" letter-spacing="1.2">${catLabel.toUpperCase()}</text>
  <text x="32" y="66" font-family="${FONT}" font-size="16" font-weight="700" fill="#1E293B">${biz}</text>
  <rect x="518" y="26" width="54" height="22" rx="6" fill="#F1F5F9"/>
  <text x="545" y="41" text-anchor="middle" font-family="${FONT}" font-size="11" font-weight="700" fill="#64748B">PMMY</text>
  <line x1="32" y1="82" x2="${W - 32}" y2="82" stroke="#F1F5F9" stroke-width="1"/>
  <!-- offer -->
  <text x="32" y="${offerY}" font-family="${FONT}" font-size="${fs}" font-weight="700" fill="#0D9488">${offerTxt}</text>
  ${tag ? `<text x="32" y="${tagY}" font-family="${FONT}" font-size="13" fill="#64748B">${tag}</text>` : ''}
  <!-- coupon code -->
  <rect x="32" y="258" width="160" height="30" rx="6" fill="#F8FAFC" stroke="#E2E8F0" stroke-width="1"/>
  <text x="44" y="278" font-family="${MONO}" font-size="14" font-weight="700" fill="#1E293B" letter-spacing="1.5">${code}</text>
  ${time_range ? `<text x="32" y="305" font-family="${FONT}" font-size="10" fill="#94A3B8">${esc(time_range)}</text>` : ''}
  <!-- QR -->
  <rect x="${qrX}" y="${qrY}" width="${qrSz}" height="${qrSz}" rx="6" fill="#fff" stroke="#E2E8F0" stroke-width="1"/>
  <svg x="${qrX + qrPad}" y="${qrY + qrPad}" width="${qrSz - qrPad * 2}" height="${qrSz - qrPad * 2}" viewBox="${qrVB}">${qrIn}</svg>
</svg>`;
  }

  if (style === 'retro') {
    const badgeLabel = esc(trunc(`${category.toUpperCase()} — ${business_name}`, 40));
    const offerY     = 80 + fs;
    const tagY       = offerY + 28;
    return `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="rbg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FF6B35"/>
      <stop offset="100%" stop-color="#F7931E"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" rx="16" fill="url(#rbg)"/>
  <rect x="3" y="3" width="${W - 6}" height="${H - 6}" rx="13" fill="none" stroke="rgba(255,255,255,0.6)" stroke-width="3" stroke-dasharray="8,5"/>
  <circle cx="-10" cy="-10" r="60" fill="rgba(255,255,255,0.15)"/>
  <circle cx="${W + 10}" cy="${H + 10}" r="50" fill="rgba(255,255,255,0.1)"/>
  <!-- badge -->
  <rect x="32" y="26" width="240" height="24" rx="12" fill="#fff"/>
  <text x="152" y="42" text-anchor="middle" font-family="${FONT}" font-size="10" font-weight="700" fill="#FF6B35">${badgeLabel}</text>
  <!-- offer -->
  <text x="32" y="${offerY}" font-family="${FONT}" font-size="${fs}" font-weight="700" fill="#fff">${offerTxt}</text>
  ${tag ? `<text x="32" y="${tagY}" font-family="${FONT}" font-size="13" font-weight="500" fill="rgba(255,255,255,0.85)">${tag}</text>` : ''}
  <!-- coupon code -->
  <rect x="32" y="258" width="160" height="28" rx="6" fill="rgba(255,255,255,0.9)"/>
  <text x="44" y="277" font-family="${MONO}" font-size="14" font-weight="700" fill="#FF6B35" letter-spacing="2">${code}</text>
  ${time_range ? `<text x="32" y="304" font-family="${FONT}" font-size="10" font-weight="600" fill="rgba(255,255,255,0.8)">${esc(time_range)}</text>` : ''}
  <!-- QR -->
  <rect x="${qrX}" y="${qrY}" width="${qrSz}" height="${qrSz}" rx="6" fill="#fff"/>
  <svg x="${qrX + qrPad}" y="${qrY + qrPad}" width="${qrSz - qrPad * 2}" height="${qrSz - qrPad * 2}" viewBox="${qrVB}">${qrIn}</svg>
</svg>`;
  }

  // Bold (default)
  const offerY = 112 + fs;
  const tagY   = offerY + 26;
  return `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bbg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${esc(grad1)}"/>
      <stop offset="100%" stop-color="${esc(grad2)}"/>
    </linearGradient>
    <radialGradient id="glow" cx="100%" cy="0%" r="50%">
      <stop offset="0%" stop-color="rgba(13,148,136,0.3)"/>
      <stop offset="100%" stop-color="rgba(13,148,136,0)"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" rx="16" fill="url(#bbg)"/>
  <rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="14" fill="none" stroke="rgba(13,148,136,0.5)" stroke-width="2" stroke-dasharray="6,4"/>
  <ellipse cx="${W}" cy="0" rx="200" ry="200" fill="url(#glow)"/>
  <!-- badge -->
  <rect x="32" y="26" width="112" height="22" rx="11" fill="rgba(13,148,136,0.2)" stroke="rgba(13,148,136,0.4)" stroke-width="1"/>
  <text x="88" y="41" text-anchor="middle" font-family="${FONT}" font-size="10" font-weight="700" fill="#14B8A6" letter-spacing="1">PMMY DEALS</text>
  <!-- category + biz -->
  <text x="32" y="68" font-family="${FONT}" font-size="11" font-weight="700" fill="#14B8A6" letter-spacing="1.5">${catLabel.toUpperCase()}</text>
  <text x="32" y="94" font-family="${FONT}" font-size="21" font-weight="700" fill="#ffffff">${biz}</text>
  <!-- offer -->
  <text x="32" y="${offerY}" font-family="${FONT}" font-size="${fs}" font-weight="700" fill="#F59E0B">${offerTxt}</text>
  ${tag ? `<text x="32" y="${tagY}" font-family="${FONT}" font-size="13" fill="rgba(255,255,255,0.65)">${tag}</text>` : ''}
  <!-- coupon code -->
  <rect x="32" y="228" width="172" height="32" rx="8" fill="rgba(245,158,11,0.12)" stroke="#F59E0B" stroke-width="1.5" stroke-dasharray="4,3"/>
  <text x="44" y="249" font-family="${MONO}" font-size="15" font-weight="700" fill="#F59E0B" letter-spacing="3">${code}</text>
  <!-- time + url -->
  ${time_range ? `<text x="32" y="280" font-family="${FONT}" font-size="11" fill="rgba(255,255,255,0.4)">${esc(time_range)}</text>` : ''}
  <text x="32" y="300" font-family="${MONO}" font-size="10" fill="rgba(255,255,255,0.3)">pmmyrelaunch.vercel.app/r/${code}</text>
  <!-- QR -->
  <rect x="${qrX}" y="${qrY}" width="${qrSz}" height="${qrSz}" rx="8" fill="#fff"/>
  <svg x="${qrX + qrPad}" y="${qrY + qrPad}" width="${qrSz - qrPad * 2}" height="${qrSz - qrPad * 2}" viewBox="${qrVB}">${qrIn}</svg>
</svg>`;
}

export async function POST(request: NextRequest) {
  let body: RenderBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  if (!body.coupon_code) {
    return NextResponse.json({ error: 'coupon_code required' }, { status: 400 });
  }

  const redemptionUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'https://pmmyrelaunch.vercel.app'}/r/${body.coupon_code}`;

  const qrRaw = await QRCode.toString(redemptionUrl, {
    type: 'svg',
    margin: 0,
    color: { dark: '#000000', light: '#ffffff' },
    errorCorrectionLevel: 'H',
  });
  const qrSvg = qrRaw.replace(/<\?xml[^?]*\?>\s*/i, '').trim();

  const svg = buildSvg(body, qrSvg);

  try {
    const png = await sharp(Buffer.from(svg))
      .resize(W * 2, H * 2, { fit: 'fill' })
      .png({ compressionLevel: 8 })
      .toBuffer();

    return new NextResponse(new Uint8Array(png), {
      headers: {
        'Content-Type': 'image/png',
        'Content-Disposition': `attachment; filename="${body.coupon_code}.png"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    console.error('[coupon/render] sharp error:', err);
    return NextResponse.json({ error: 'Render failed' }, { status: 500 });
  }
}
