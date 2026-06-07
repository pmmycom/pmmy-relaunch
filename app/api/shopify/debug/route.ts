import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

// Temporary debug endpoint — remove after confirming HMAC works
// Usage: paste the full Shopify callback URL here as ?url=<encoded url>
// OR pass individual params: ?shop=X&code=X&state=X&timestamp=X&hmac=X
export async function GET(request: NextRequest) {
  const secret = process.env.SHOPIFY_API_SECRET;

  if (!secret) {
    return NextResponse.json({ error: 'SHOPIFY_API_SECRET is not set in env' });
  }

  const sp = request.nextUrl.searchParams;
  const hmacFromShopify = sp.get('hmac');

  if (!hmacFromShopify) {
    return NextResponse.json({
      status: 'ready',
      secret_length: secret.length,
      secret_prefix: secret.slice(0, 6) + '…',
      instructions: 'Pass the Shopify callback query params to this endpoint to verify HMAC. e.g. /api/shopify/debug?code=X&shop=X&state=X&timestamp=X&hmac=X',
    });
  }

  // Compute HMAC the same way the callback does
  const pairs: string[] = [];
  sp.forEach((v, k) => { if (k !== 'hmac') pairs.push(`${k}=${v}`); });
  pairs.sort();
  const message = pairs.join('&');

  const computed = crypto
    .createHmac('sha256', secret)
    .update(message)
    .digest('hex');

  const match = computed === hmacFromShopify;

  return NextResponse.json({
    match,
    secret_length:  secret.length,
    secret_prefix:  secret.slice(0, 6) + '…',
    message_signed: message,
    hmac_from_shopify: hmacFromShopify,
    hmac_computed:     computed,
  });
}
