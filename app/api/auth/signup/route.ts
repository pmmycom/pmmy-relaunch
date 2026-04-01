import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase';
import { hashPassword, generateJWT, generateVerificationToken } from '@/lib/auth';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password, businessName, category } = body;

    // Validation
    if (!email || !password || !businessName || !category) {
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

    const supabase = getSupabaseServiceClient();

    // Check if email already exists
    const { data: existingVendor } = await supabase
      .from('vendors')
      .select('id')
      .eq('email', email)
      .single();

    if (existingVendor) {
      return NextResponse.json(
        { error: 'Email already registered' },
        { status: 409 }
      );
    }

    // Hash password and generate tokens
    const hashedPassword = await hashPassword(password);
    const verificationToken = generateVerificationToken();

    // Create vendor in database
    const { data: newVendor, error: insertError } = await supabase
      .from('vendors')
      .insert({
        email,
        hashed_password: hashedPassword,
        business_name: businessName,
        category,
        email_verification_token: verificationToken,
        email_verified: false,
      })
      .select('id, email')
      .single();

    if (insertError || !newVendor) {
      return NextResponse.json(
        { error: 'Failed to create account' },
        { status: 500 }
      );
    }

    // TODO: Send verification email via Resend
    console.log(
      `[DEV] Verification link: ${process.env.NEXT_PUBLIC_APP_URL}/auth/verify-email?token=${verificationToken}`
    );

    // Generate JWT token
    const token = generateJWT(newVendor.id, newVendor.email);

    // Create response with HTTP-only cookie
    const response = NextResponse.json(
      {
        success: true,
        message: 'Account created. Please check your email to verify.',
        vendor: {
          id: newVendor.id,
          email: newVendor.email,
        },
      },
      { status: 201 }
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
    console.error('Signup error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
