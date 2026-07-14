import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { getVendorProfile } from '@/lib/auth';
import { applyRateLimit } from '@/lib/api-helpers';

export async function POST(request: NextRequest) {
  const limited = applyRateLimit(request, 'auth:login', { limit: 10, windowSec: 60 });
  if (limited) return limited;
  try {
    const body = await request.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password required' },
        { status: 400 }
      );
    }

    // Collect cookies Supabase wants to set, apply them to the final response
    const cookiesToSet: Array<{ name: string; value: string; options: Parameters<typeof NextResponse.prototype.cookies.set>[2] }> = [];

    // Use SSR client so session cookies are written to the HTTP response
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(incoming) {
            incoming.forEach((c) => cookiesToSet.push(c));
          },
        },
      }
    );

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error || !data.user) {
      return NextResponse.json(
        { error: 'Invalid email or password' },
        { status: 401 }
      );
    }

    if (!data.user.email_confirmed_at) {
      return NextResponse.json(
        {
          error: 'Please verify your email before logging in',
          requiresVerification: true,
        },
        { status: 403 }
      );
    }

    const vendor = await getVendorProfile(data.user.id);

    if (!vendor) {
      return NextResponse.json(
        { error: 'Vendor profile not found' },
        { status: 404 }
      );
    }

    const response = NextResponse.json(
      {
        success: true,
        vendor: {
          id: vendor.id,
          userId: vendor.user_id,
          businessName: vendor.business_name,
          email: data.user.email,
        },
      },
      { status: 200 }
    );

    // Write session cookies onto the response
    cookiesToSet.forEach(({ name, value, options }) => {
      response.cookies.set(name, value, options);
    });

    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
