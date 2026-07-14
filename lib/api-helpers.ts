import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { rateLimit, rlHeaders } from './rate-limit';

/* ── Consistent error/success responses ────────────────────────────── */

export function ok<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export function err(message: string, status: number, detail?: unknown) {
  const body: Record<string, unknown> = { error: message };
  if (detail !== undefined && process.env.NODE_ENV !== 'production') body.detail = detail;
  return NextResponse.json(body, { status });
}

export function validationErr(issues: z.ZodIssue[]) {
  return NextResponse.json(
    { error: 'Validation failed', issues: issues.map(i => ({ path: i.path.join('.'), message: i.message })) },
    { status: 422 },
  );
}

/* ── Parse + validate request body with Zod ────────────────────────── */

export async function parseBody<T>(req: NextRequest, schema: z.ZodType<T>): Promise<{ data: T } | NextResponse> {
  let raw: unknown;
  try { raw = await req.json(); }
  catch { return err('Invalid JSON', 400); }

  const result = schema.safeParse(raw);
  if (!result.success) return validationErr(result.error.issues);
  return { data: result.data };
}

/* ── Supabase service client (bypasses RLS) ─────────────────────────── */

export function serviceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  );
}

/* ── Resolve authenticated vendor from session cookie ───────────────── */

interface VendorSession {
  userId:   string;
  vendorId: string;
  tier:     string;
}

export async function resolveVendor(req: NextRequest): Promise<VendorSession | NextResponse> {
  const cookieStore = await cookies();
  const auth = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (toSet) => toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options)),
      },
    },
  );

  const { data: { session } } = await auth.auth.getSession();
  if (!session) return err('Unauthorized', 401);

  const { data: vendor } = await serviceClient()
    .from('vendors')
    .select('id, subscription_tier')
    .eq('user_id', session.user.id)
    .single();

  if (!vendor) return err('Vendor profile not found', 404);

  return { userId: session.user.id, vendorId: vendor.id, tier: vendor.subscription_tier ?? 'free' };
}

/* ── Apply rate limit; return error response if exceeded ─────────────── */

export function applyRateLimit(
  req: NextRequest,
  key: string,
  opts: { limit: number; windowSec: number },
): NextResponse | null {
  const ip     = req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'anon';
  const result = rateLimit(`${key}:${ip}`, opts);
  if (!result.success) {
    return NextResponse.json(
      { error: 'Too many requests — please try again later.' },
      { status: 429, headers: rlHeaders(result) },
    );
  }
  return null;
}
