import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase';
import { isValidVerificationToken } from '@/lib/auth';

export async function GET(request: NextRequest) {
  try {
    const token = request.nextUrl.searchParams.get('token');

    if (!token || !isValidVerificationToken(token)) {
      return NextResponse.json(
        { error: 'Invalid or expired verification token' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseServiceClient();

    // Find vendor with this token
    const { data: vendor, error: selectError } = await supabase
      .from('vendors')
      .select('id')
      .eq('email_verification_token', token)
      .single();

    if (selectError || !vendor) {
      return NextResponse.json(
        { error: 'Invalid or expired verification token' },
        { status: 400 }
      );
    }

    // Update vendor to mark email as verified
    const { error: updateError } = await supabase
      .from('vendors')
      .update({
        email_verified: true,
        email_verification_token: null,
      })
      .eq('id', vendor.id);

    if (updateError) {
      return NextResponse.json(
        { error: 'Failed to verify email' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { success: true, message: 'Email verified successfully' },
      { status: 200 }
    );
  } catch (error) {
    console.error('Verification error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
