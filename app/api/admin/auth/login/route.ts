import { NextRequest, NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import { applyRateLimit } from '@/lib/api-helpers';

const ADMIN_EMAIL    = process.env.ADMIN_EMAIL    || '';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const JWT_SECRET     = process.env.JWT_SECRET     || 'change-in-production';

export async function POST(request: NextRequest) {
  const limited = applyRateLimit(request, 'admin:login', { limit: 5, windowSec: 300 });
  if (limited) return limited;
  let body: { email?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const { email, password } = body;

  if (!email || !password) {
    return NextResponse.json({ error: 'Email and password required' }, { status: 400 });
  }

  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    return NextResponse.json({ error: 'Admin credentials not configured' }, { status: 500 });
  }

  if (email.toLowerCase() !== ADMIN_EMAIL.toLowerCase() || password !== ADMIN_PASSWORD) {
    return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
  }

  const token = jwt.sign(
    { role: 'admin', email: ADMIN_EMAIL },
    JWT_SECRET,
    { expiresIn: '24h' },
  );

  const response = NextResponse.json({ ok: true });
  response.cookies.set('pmmy-admin-session', token, {
    httpOnly:  true,
    secure:    process.env.NODE_ENV === 'production',
    sameSite:  'lax',
    maxAge:    60 * 60 * 24,
    path:      '/',
  });
  return response;
}
