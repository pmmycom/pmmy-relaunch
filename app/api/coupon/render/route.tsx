import { NextRequest, NextResponse } from 'next/server';
import { ImageResponse } from 'next/og';
import QRCode from 'qrcode';
import fs from 'fs';
import path from 'path';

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

function trunc(s: string, n: number) {
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

function offerFontSize(offer: string) {
  if (offer.length <= 10) return 96;
  if (offer.length <= 16) return 76;
  if (offer.length <= 22) return 58;
  return 46;
}

let _fontData: ArrayBuffer | null = null;
function getFont(): ArrayBuffer {
  if (!_fontData) {
    const p = path.join(process.cwd(), 'node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf');
    _fontData = fs.readFileSync(p).buffer as ArrayBuffer;
  }
  return _fontData;
}

const W = 1200;
const H = 630;

function BoldCard({ biz, offerTxt, tag, catLabel, coupon_code, grad1, grad2, time_range, fs: fontSize, qrDataUrl }: {
  biz: string; offerTxt: string; tag: string; catLabel: string; coupon_code: string;
  grad1: string; grad2: string; time_range: string; fs: number; qrDataUrl: string;
}) {
  return (
    <div style={{
      width: W, height: H,
      background: `linear-gradient(135deg, ${grad1} 0%, ${grad2} 100%)`,
      borderRadius: 32, padding: 60, display: 'flex', flexDirection: 'column',
      border: '4px solid rgba(13,148,136,0.45)',
    }}>
      {/* Badge */}
      <div style={{ display: 'flex', background: 'rgba(13,148,136,0.2)', border: '2px solid rgba(13,148,136,0.5)', borderRadius: 24, padding: '8px 22px', alignSelf: 'flex-start', marginBottom: 20 }}>
        <span style={{ color: '#14B8A6', fontSize: 22, fontWeight: 700, letterSpacing: 2 }}>PMMY DEALS</span>
      </div>

      {/* Category */}
      <span style={{ color: '#14B8A6', fontSize: 24, fontWeight: 700, letterSpacing: 4, textTransform: 'uppercase', marginBottom: 10 }}>
        {catLabel}
      </span>

      {/* Business name */}
      <span style={{ color: '#ffffff', fontSize: 46, fontWeight: 700, marginBottom: 12, lineHeight: 1.1 }}>
        {biz}
      </span>

      {/* Offer */}
      <span style={{ color: '#F59E0B', fontSize: fontSize, fontWeight: 700, lineHeight: 1, marginBottom: tag ? 20 : 32 }}>
        {offerTxt}
      </span>

      {/* Tagline */}
      {tag && (
        <span style={{ color: 'rgba(255,255,255,0.65)', fontSize: 28, marginBottom: 32, lineHeight: 1.4 }}>
          {tag}
        </span>
      )}

      {/* Bottom row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 'auto' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* Coupon code */}
          <div style={{ display: 'flex', padding: '14px 28px', background: 'rgba(245,158,11,0.15)', border: '3px dashed #F59E0B', borderRadius: 14 }}>
            <span style={{ color: '#F59E0B', fontSize: 36, fontWeight: 700, letterSpacing: 8 }}>
              {coupon_code}
            </span>
          </div>
          {time_range && (
            <span style={{ color: 'rgba(255,255,255,0.45)', fontSize: 22 }}>
              {time_range}
            </span>
          )}
          <span style={{ color: 'rgba(255,255,255,0.3)', fontSize: 20 }}>
            pmmyrelaunch.vercel.app/r/{coupon_code}
          </span>
        </div>

        {/* QR code */}
        <div style={{ display: 'flex', background: '#ffffff', borderRadius: 18, padding: 14 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qrDataUrl} width={160} height={160} alt="QR" />
        </div>
      </div>
    </div>
  );
}

function MinimalCard({ biz, offerTxt, tag, catLabel, coupon_code, time_range, fs: fontSize, qrDataUrl }: {
  biz: string; offerTxt: string; tag: string; catLabel: string; coupon_code: string;
  time_range: string; fs: number; qrDataUrl: string;
}) {
  return (
    <div style={{
      width: W, height: H,
      background: '#FFFFFF',
      borderRadius: 32, padding: 60, display: 'flex', flexDirection: 'column',
      border: '3px solid #E2E8F0',
    }}>
      {/* Top row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={{ color: '#94A3B8', fontSize: 20, fontWeight: 700, letterSpacing: 2, textTransform: 'uppercase' }}>
            {catLabel}
          </span>
          <span style={{ color: '#1E293B', fontSize: 36, fontWeight: 700 }}>
            {biz}
          </span>
        </div>
        <div style={{ display: 'flex', background: '#F1F5F9', borderRadius: 12, padding: '10px 20px' }}>
          <span style={{ color: '#64748B', fontSize: 22, fontWeight: 700 }}>PMMY</span>
        </div>
      </div>

      {/* Divider */}
      <div style={{ display: 'flex', height: 2, background: '#F1F5F9', marginBottom: 32 }} />

      {/* Offer */}
      <span style={{ color: '#0D9488', fontSize: fontSize, fontWeight: 700, lineHeight: 1, marginBottom: tag ? 20 : 0 }}>
        {offerTxt}
      </span>

      {/* Tagline */}
      {tag && (
        <span style={{ color: '#64748B', fontSize: 26, lineHeight: 1.5, marginBottom: 0 }}>
          {tag}
        </span>
      )}

      {/* Bottom row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 'auto' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', padding: '12px 24px', background: '#F8FAFC', border: '2px solid #E2E8F0', borderRadius: 10 }}>
            <span style={{ color: '#1E293B', fontSize: 34, fontWeight: 700, letterSpacing: 4 }}>
              {coupon_code}
            </span>
          </div>
          {time_range && (
            <span style={{ color: '#94A3B8', fontSize: 20 }}>{time_range}</span>
          )}
        </div>
        <div style={{ display: 'flex', background: '#fff', border: '2px solid #E2E8F0', borderRadius: 14, padding: 10 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qrDataUrl} width={140} height={140} alt="QR" />
        </div>
      </div>
    </div>
  );
}

function RetroCard({ biz, offerTxt, tag, catLabel, coupon_code, time_range, fs: fontSize, qrDataUrl }: {
  biz: string; offerTxt: string; tag: string; catLabel: string; coupon_code: string;
  time_range: string; fs: number; qrDataUrl: string;
}) {
  return (
    <div style={{
      width: W, height: H,
      background: 'linear-gradient(135deg, #FF6B35 0%, #F7931E 100%)',
      borderRadius: 32, padding: 60, display: 'flex', flexDirection: 'column',
      border: '5px dashed rgba(255,255,255,0.6)',
    }}>
      {/* Badge pill */}
      <div style={{ display: 'flex', background: '#ffffff', borderRadius: 30, padding: '10px 26px', alignSelf: 'flex-start', marginBottom: 28 }}>
        <span style={{ color: '#FF6B35', fontSize: 22, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1 }}>
          {catLabel} — {biz}
        </span>
      </div>

      {/* Offer */}
      <span style={{ color: '#ffffff', fontSize: fontSize, fontWeight: 700, lineHeight: 1, marginBottom: tag ? 20 : 32 }}>
        {offerTxt}
      </span>

      {/* Tagline */}
      {tag && (
        <span style={{ color: 'rgba(255,255,255,0.88)', fontSize: 28, fontWeight: 500, marginBottom: 32, lineHeight: 1.4 }}>
          {tag}
        </span>
      )}

      {/* Bottom row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 'auto' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', padding: '12px 28px', background: 'rgba(255,255,255,0.92)', borderRadius: 12 }}>
            <span style={{ color: '#FF6B35', fontSize: 36, fontWeight: 700, letterSpacing: 6 }}>
              {coupon_code}
            </span>
          </div>
          {time_range && (
            <span style={{ color: 'rgba(255,255,255,0.85)', fontSize: 22, fontWeight: 600 }}>
              {time_range}
            </span>
          )}
        </div>
        <div style={{ display: 'flex', background: '#ffffff', borderRadius: 14, padding: 12 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qrDataUrl} width={148} height={148} alt="QR" />
        </div>
      </div>
    </div>
  );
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

  const biz      = trunc(business_name, 34);
  const offerTxt = trunc(offer, 26);
  const tag      = trunc(tagline, 68);
  const catLabel = category.charAt(0).toUpperCase() + category.slice(1);
  const fontSize = offerFontSize(offer);

  // QR code as base64 PNG data URL
  const redemptionUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'https://pmmyrelaunch.vercel.app'}/r/${coupon_code}`;
  const qrBuf = await QRCode.toBuffer(redemptionUrl, {
    type: 'png', width: 320, margin: 2,
    color: { dark: '#000000', light: '#ffffff' },
    errorCorrectionLevel: 'H',
  });
  const qrDataUrl = `data:image/png;base64,${qrBuf.toString('base64')}`;

  const shared = { biz, offerTxt, tag, catLabel, coupon_code, time_range, fs: fontSize, qrDataUrl };

  const card =
    style === 'minimal' ? <MinimalCard {...shared} /> :
    style === 'retro'   ? <RetroCard   {...shared} /> :
    <BoldCard {...shared} grad1={grad1} grad2={grad2} />;

  try {
    const imageResponse = new ImageResponse(card, {
      width: W,
      height: H,
      fonts: [{ name: 'Geist', data: getFont(), weight: 400, style: 'normal' }],
    });

    const buffer = await imageResponse.arrayBuffer();
    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'image/png',
        'Content-Disposition': `attachment; filename="${coupon_code}.png"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    console.error('[coupon/render] ImageResponse error:', err);
    return NextResponse.json({ error: 'Render failed' }, { status: 500 });
  }
}
