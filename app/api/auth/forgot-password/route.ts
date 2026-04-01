import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase';
import { generateVerificationToken } from '@/lib/auth';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email } = body;

    if (!email) {
      return NextResponse.json(
        { error: 'Email is required' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseServiceClient();

    // Find vendor by email
    const { data: vendor, error: selectError } = await supabase
      .from('vendors')
      .select('id')
      .eq('email', email)
      .single();

    // Don't reveal if email exists or not (security best practice)
    if (selectError || !vendor) {
      return NextResponse.json(
        {
          success: true,
          message: 'If an account exists, a reset link has been sent to that email.',
        },
        { status: 200 }
      );
    }

    // Generate reset token
    const resetToken = generateVerificationToken();

    // Store reset token in database (with expiry in real implementation)
    const { error: updateError } = await supabase
      .from('vendors')
      .update({
        email_verification_token: resetToken, // Reusing this field for simplicity
      })
      .eq('id', vendor.id);

    if (updateError) {
      console.error('Error storing reset token:', updateError);
      return NextResponse.json(
        {
          success: true,
          message: 'If an account exists, a reset link has been sent to that email.',
        },
        { status: 200 }
      );
    }

    // TODO: Send password reset email via Resend
    console.log(
      `[DEV] Password reset link: ${process.env.NEXT_PUBLIC_APP_URL}/auth/reset-password?token=${resetToken}`
    );

    return NextResponse.json(
      {
        success: true,
        message: 'If an account exists, a reset link has been sent to that email.',
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Forgot password error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
