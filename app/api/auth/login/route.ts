import { NextRequest, NextResponse } from 'next/server';
import { signInVendor, getVendorProfile } from '@/lib/auth';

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

    // Sign in with Supabase Auth
    const authData = await signInVendor(email, password);

    // Get vendor profile
    const vendor = await getVendorProfile(authData.user.id);

    if (!vendor) {
      return NextResponse.json(
        { error: 'Vendor profile not found' },
        { status: 404 }
      );
    }

    // Create response
    const response = NextResponse.json(
      {
        success: true,
        vendor: {
          id: vendor.id,
          userId: vendor.user_id,
          businessName: vendor.business_name,
          email: authData.user.email,
        },
      },
      { status: 200 }
    );

    // Supabase automatically sets session cookies (sb-access-token, sb-refresh-token)
    // These are handled by the Supabase client automatically

    return response;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    console.error('Login error:', error);

    // Check for email verification error
    if (errorMessage.includes('Email not verified')) {
      return NextResponse.json(
        {
          error: 'Please verify your email before logging in',
          requiresVerification: true,
        },
        { status: 403 }
      );
    }

    return NextResponse.json(
      { error: 'Invalid email or password' },
      { status: 401 }
    );
  }
}
