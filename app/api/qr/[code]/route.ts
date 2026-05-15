import { NextRequest, NextResponse } from 'next/server';
import QRCode from 'qrcode';

const REDEMPTION_BASE = `${process.env.NEXT_PUBLIC_APP_URL || 'https://pmmyrelaunch.vercel.app'}/r`;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  const { code: rawCode } = await context.params;
  const code   = rawCode.toUpperCase();
  const format = request.nextUrl.searchParams.get('format') ?? 'svg';
  const url    = `${REDEMPTION_BASE}/${code}`;

  const cacheHeaders = {
    'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
  };

  if (format === 'png') {
    const buf = await QRCode.toBuffer(url, {
      type:           'png',
      width:          512,
      margin:         2,
      color:          { dark: '#000000', light: '#ffffff' },
      errorCorrectionLevel: 'H',
    });
    return new NextResponse(new Uint8Array(buf), {
      headers: { 'Content-Type': 'image/png', ...cacheHeaders },
    });
  }

  // SVG (default)
  const svg = await QRCode.toString(url, {
    type:                 'svg',
    margin:               2,
    color:                { dark: '#000000', light: '#ffffff' },
    errorCorrectionLevel: 'H',
  });
  return new NextResponse(svg, {
    headers: { 'Content-Type': 'image/svg+xml', ...cacheHeaders },
  });
}
