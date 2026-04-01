import { NextRequest, NextResponse } from 'next/server';
import { resetPassword } from '@/lib/auth';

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

    // Request password reset with Supabase Auth
    // Supabase sends reset email automatically
    await resetPassword(email);

    // Always return success message for security (don't reveal if email exists)
    return NextResponse.json(
      {
        success: true,
        message: 'If an account exists, a password reset link has been sent to that email.',
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Forgot password error:', error);

    // Still return success for security reasons
    return NextResponse.json(
      {
        success: true,
        message: 'If an account exists, a password reset link has been sent to that email.',
      },
      { status: 200 }
    );
  }
}
