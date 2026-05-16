import { NextRequest, NextResponse } from 'next/server';
import QRCode from 'qrcode';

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
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function buildHtml(body: RenderBody, qrSvg: string): string {
  const {
    coupon_code,
    business_name = 'Your Business',
    offer         = 'Special Deal',
    tagline       = '',
    grad1         = '#0F2E56',
    grad2         = '#1A3F6F',
    cat_icon      = '🍽️',
    category      = 'restaurant',
    time_range    = '',
    style         = 'bold',
  } = body;

  const catLabel = category.charAt(0).toUpperCase() + category.slice(1);
  const qr = `<div class="qr">${qrSvg}</div>`;

  const styles: Record<string, string> = {
    bold: `
      .card {
        width:600px; background:linear-gradient(135deg,${esc(grad1)},${esc(grad2)});
        border-radius:16px; padding:32px; position:relative; overflow:hidden;
        font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
        border:2px dashed rgba(13,148,136,0.5);
      }
      .glow { position:absolute;top:-60px;right:-60px;width:240px;height:240px;
        background:radial-gradient(circle,rgba(13,148,136,0.25),transparent 70%);
        border-radius:50%; pointer-events:none; }
      .badge { display:inline-block;background:rgba(13,148,136,0.2);border:1px solid rgba(13,148,136,0.4);
        border-radius:20px;padding:3px 10px;font-size:10px;font-weight:700;color:#14B8A6;
        text-transform:uppercase;letter-spacing:1px; }
      .eyebrow { font-size:12px;font-weight:700;color:#14B8A6;text-transform:uppercase;
        letter-spacing:1.5px;margin-bottom:8px; }
      .biz { font-size:22px;font-weight:800;color:#fff;margin-bottom:6px; }
      .offer { font-size:48px;font-weight:900;color:#F59E0B;letter-spacing:-2px;line-height:1;margin-bottom:10px; }
      .tagline { font-size:14px;color:rgba(255,255,255,0.65);margin-bottom:16px;line-height:1.5; }
      .code { display:inline-block;padding:8px 18px;background:rgba(245,158,11,0.12);
        border:1.5px dashed #F59E0B;border-radius:8px;font-family:monospace;font-size:16px;
        color:#F59E0B;font-weight:700;letter-spacing:3px;margin-bottom:20px; }
      .bottom { display:flex;justify-content:space-between;align-items:flex-end; }
      .time { font-size:11px;color:rgba(255,255,255,0.4);margin-bottom:4px; }
      .url  { font-size:11px;color:rgba(255,255,255,0.3);font-family:monospace; }
      .qr { width:72px;height:72px;background:#fff;border-radius:8px;padding:5px;flex-shrink:0; }
      .qr svg { width:62px;height:62px;display:block; }
    `,
    minimal: `
      .card {
        width:600px; background:#FFFFFF; border-radius:16px; padding:32px;
        font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
        border:1.5px solid #E2E8F0;
      }
      .top-row { display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:16px; }
      .eyebrow { font-size:10px;font-weight:600;color:#94A3B8;text-transform:uppercase;letter-spacing:1.2px;margin-bottom:3px; }
      .biz { font-size:16px;font-weight:700;color:#1E293B; }
      .badge { background:#F1F5F9;border-radius:8px;padding:4px 10px;font-size:10px;font-weight:700;color:#64748B;text-transform:uppercase; }
      .divider { border:none;border-top:1px solid #F1F5F9;margin:0 -32px 20px; }
      .offer { font-size:44px;font-weight:800;color:#0D9488;line-height:1;margin-bottom:8px; }
      .tagline { font-size:13px;color:#64748B;margin-bottom:20px;line-height:1.5; }
      .bottom { display:flex;justify-content:space-between;align-items:center; }
      .code { font-family:monospace;font-size:15px;font-weight:700;color:#1E293B;
        background:#F8FAFC;border:1px solid #E2E8F0;border-radius:6px;padding:6px 12px;letter-spacing:1.5px; }
      .time { font-size:10px;color:#94A3B8;margin-top:6px; }
      .qr { width:64px;height:64px;background:#fff;border:1px solid #E2E8F0;border-radius:6px;padding:4px;flex-shrink:0; }
      .qr svg { width:56px;height:56px;display:block; }
    `,
    retro: `
      .card {
        width:600px; background:linear-gradient(135deg,#FF6B35,#F7931E);
        border-radius:16px; padding:32px; position:relative; overflow:hidden;
        font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
        border:3px dashed rgba(255,255,255,0.6);
      }
      .circle1 { position:absolute;top:-40px;left:-40px;width:120px;height:120px;
        background:rgba(255,255,255,0.15);border-radius:50%;pointer-events:none; }
      .circle2 { position:absolute;bottom:-30px;right:-30px;width:100px;height:100px;
        background:rgba(255,255,255,0.1);border-radius:50%;pointer-events:none; }
      .badge { display:inline-block;background:#fff;border-radius:20px;padding:3px 12px;
        font-size:10px;font-weight:800;color:#FF6B35;text-transform:uppercase;letter-spacing:1px;margin-bottom:12px; }
      .offer { font-size:52px;font-weight:900;color:#fff;text-shadow:2px 2px 0 rgba(0,0,0,0.15);
        line-height:1;margin-bottom:8px; }
      .tagline { font-size:14px;color:rgba(255,255,255,0.85);margin-bottom:16px;font-weight:500;line-height:1.5; }
      .bottom { display:flex;justify-content:space-between;align-items:flex-end; }
      .code { display:inline-block;padding:7px 16px;background:rgba(255,255,255,0.9);
        border-radius:6px;font-family:monospace;font-size:15px;color:#FF6B35;font-weight:800;letter-spacing:2px; }
      .time { font-size:10px;color:rgba(255,255,255,0.8);margin-top:5px;font-weight:600; }
      .qr { width:64px;height:64px;background:#fff;border-radius:6px;padding:4px;flex-shrink:0; }
      .qr svg { width:56px;height:56px;display:block; }
    `,
  };

  const boldBody = `
    <div class="glow"></div>
    <div class="badge">PMMY DEALS</div>
    <div class="eyebrow" style="margin-top:8px">${esc(cat_icon)} ${esc(catLabel)}</div>
    <div class="biz">${esc(business_name)}</div>
    <div class="offer">${esc(offer)}</div>
    ${tagline ? `<div class="tagline">${esc(tagline.slice(0,100))}</div>` : ''}
    <div class="code">${esc(coupon_code)}</div>
    <div class="bottom">
      <div>
        ${time_range ? `<div class="time">⏰ ${esc(time_range)}</div>` : ''}
        <div class="url">pmmyrelaunch.vercel.app/r/${esc(coupon_code)}</div>
      </div>
      ${qr}
    </div>
  `;

  const minimalBody = `
    <div class="top-row">
      <div>
        <div class="eyebrow">${esc(cat_icon)} ${esc(catLabel)}</div>
        <div class="biz">${esc(business_name)}</div>
      </div>
      <div class="badge">PMMY</div>
    </div>
    <hr class="divider"/>
    <div class="offer">${esc(offer)}</div>
    ${tagline ? `<div class="tagline">${esc(tagline.slice(0,100))}</div>` : ''}
    <div class="bottom">
      <div>
        <div class="code">${esc(coupon_code)}</div>
        ${time_range ? `<div class="time">⏰ ${esc(time_range)}</div>` : ''}
      </div>
      ${qr}
    </div>
  `;

  const retroBody = `
    <div class="circle1"></div>
    <div class="circle2"></div>
    <div class="badge">${esc(cat_icon)} ${esc(catLabel)} ✦ ${esc(business_name)}</div>
    <div class="offer">${esc(offer)}</div>
    ${tagline ? `<div class="tagline">${esc(tagline.slice(0,80))}</div>` : ''}
    <div class="bottom">
      <div>
        <div class="code">${esc(coupon_code)}</div>
        ${time_range ? `<div class="time">⏰ ${esc(time_range)}</div>` : ''}
      </div>
      ${qr}
    </div>
  `;

  const bodies: Record<string, string> = { bold: boldBody, minimal: minimalBody, retro: retroBody };

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body { width:600px; background:transparent; }
  ${styles[style] ?? styles.bold}
</style>
</head>
<body>
<div class="card">
  ${bodies[style] ?? bodies.bold}
</div>
</body>
</html>`;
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
    type: 'svg', margin: 0,
    color: { dark: '#000000', light: '#ffffff' },
    errorCorrectionLevel: 'H',
  });
  const qrSvg = qrRaw.replace(/<\?xml[^?]*\?>\s*/i, '').trim();

  const html = buildHtml(body, qrSvg);

  const puppeteer = (await import('puppeteer-core')).default;

  let executablePath: string;
  let launchArgs: string[] = [
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--disable-gpu',
    '--disable-extensions',
    '--single-process',
  ];

  try {
    if (process.env.NODE_ENV === 'production') {
      // Vercel doesn't set AWS_EXECUTION_ENV, so chromium-min's isRunningInAwsLambdaNode20()
      // returns false → al2023.tar.br is never extracted → libnss3.so not found.
      // Forcing this env var makes the package extract al2023 libs and set LD_LIBRARY_PATH.
      process.env.AWS_EXECUTION_ENV ??= 'AWS_Lambda_nodejs20.x';

      const chromium = (await import('@sparticuz/chromium-min')).default;
      chromium.setGraphicsMode = false;
      const packUrl =
        process.env.CHROMIUM_REMOTE_EXEC_PATH ||
        'https://github.com/Sparticuz/chromium/releases/download/v131.0.0/chromium-v131.0.0-pack.tar';
      executablePath = await chromium.executablePath(packUrl);
      launchArgs = [...chromium.args, ...launchArgs];
    } else {
      executablePath = process.env.CHROME_EXECUTABLE_PATH
        || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
    }
  } catch (err) {
    console.error('[coupon/render] chromium setup error:', err);
    return NextResponse.json({ error: 'Chromium setup failed', detail: String(err) }, { status: 500 });
  }

  let browser;
  try {
    browser = await puppeteer.launch({ executablePath, args: launchArgs, headless: true });
  } catch (err) {
    console.error('[coupon/render] puppeteer launch error:', err);
    return NextResponse.json({ error: 'Browser launch failed', detail: String(err) }, { status: 500 });
  }

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 600, height: 400, deviceScaleFactor: 2 });
    await page.setContent(html, { waitUntil: 'domcontentloaded' });

    const el = await page.$('.card');
    const png = el
      ? await el.screenshot({ type: 'png', omitBackground: body.style !== 'minimal' })
      : await page.screenshot({ type: 'png', clip: { x:0, y:0, width:600, height:400 } });

    return new NextResponse(new Uint8Array(png as Buffer), {
      headers: {
        'Content-Type': 'image/png',
        'Content-Disposition': `attachment; filename="${body.coupon_code}.png"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    console.error('[coupon/render] screenshot error:', err);
    return NextResponse.json({ error: 'Screenshot failed', detail: String(err) }, { status: 500 });
  } finally {
    await browser.close();
  }
}
