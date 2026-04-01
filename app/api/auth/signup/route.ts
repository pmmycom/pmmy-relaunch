import { NextRequest, NextResponse } from 'next/server';
import { signUpVendor } from '@/lib/auth';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password, businessName, category, location_lat, location_lng, zip_code } = body;

    // Validation
    if (!email || !password || !businessName || !category || location_lat === undefined || location_lng === undefined || !zip_code) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: 'Password must be at least 8 characters' },
        { status: 400 }
      );
    }

    // Validate location coordinates
    const lat = parseFloat(String(location_lat));
    const lng = parseFloat(String(location_lng));

    if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return NextResponse.json(
        { error: 'Invalid location coordinates' },
        { status: 400 }
      );
    }

    // Sign up vendor with Supabase Auth
    // Vendor record will be auto-created by database trigger
    const authData = await signUpVendor(
      email,
      password,
      businessName,
      category,
      lat,
      lng,
      zip_code
    );

    // Supabase automatically sends verification email
    console.log(`[AUTH] User ${authData.user?.id} signed up. Verification email sent to ${email}`);

    return NextResponse.json(
      {
        success: true,
        message: 'Account created. Please check your email to verify your address.',
        user: {
          id: authData.user?.id,
          email: authData.user?.email,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    console.error('Signup error:', error);

    // Check for email already in use
    if (errorMessage.includes('already registered') || errorMessage.includes('User already exists')) {
      return NextResponse.json(
        { error: 'Email already registered' },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}
