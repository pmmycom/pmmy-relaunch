import { NextRequest, NextResponse } from 'next/server';
import { signUpVendor } from '@/lib/auth';
import { applyRateLimit } from '@/lib/api-helpers';

export async function POST(request: NextRequest) {
  const limited = applyRateLimit(request, 'auth:signup', { limit: 5, windowSec: 3600 });
  if (limited) return limited;
  try {
    const body = await request.json();
    const { email, password, businessName, category, location_lat, location_lng, zip_code } = body;

    // Validation
    if (!email || !password || !businessName || !category || !zip_code) {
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

    // Validate optional location coordinates
    let lat: number | null = null;
    let lng: number | null = null;

    if (location_lat !== null && location_lat !== undefined && location_lat !== '') {
      lat = parseFloat(String(location_lat));
      if (isNaN(lat) || lat < -90 || lat > 90) {
        return NextResponse.json({ error: 'Invalid latitude' }, { status: 400 });
      }
    }
    if (location_lng !== null && location_lng !== undefined && location_lng !== '') {
      lng = parseFloat(String(location_lng));
      if (isNaN(lng) || lng < -180 || lng > 180) {
        return NextResponse.json({ error: 'Invalid longitude' }, { status: 400 });
      }
    }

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
