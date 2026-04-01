import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase';
import { verifyPassword, generateJWT } from '@/lib/auth';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password } = body;

    // Validation
    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password required' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseServiceClient();

    // Find vendor by email
    const { data: vendor, error: selectError } = await supabase
      .from('vendors')
      .select('id, email, hashed_password, email_verified')
      .eq('email', email)
      .single();

    if (selectError || !vendor) {
      return NextResponse.json(
        { error: 'Invalid email or password' },
        { status: 401 }
      );
    }

    // Verify password
    const isPasswordValid = await verifyPassword(password, vendor.hashed_password);
    if (!isPasswordValid) {
      return NextResponse.json(
        { error: 'Invalid email or password' },
        { status: 401 }
      );
    }

    // Check if email is verified
    if (!vendor.email_verified) {
      return NextResponse.json(
        {
          error: 'Please verify your email before logging in',
          requiresVerification: true,
        },
        { status: 403 }
      );
    }

    // Generate JWT token
    const token = generateJWT(vendor.id, vendor.email);

    // Create response with HTTP-only cookie
    const response = NextResponse.json(
      {
        success: true,
        vendor: {
          id: vendor.id,
          email: vendor.email,
        },
      },
      { status: 200 }
    );

    // Set HTTP-only cookie
    response.cookies.set({
      name: 'authToken',
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7, // 7 days
      path: '/',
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
