import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    // With Supabase Auth, email verification is handled automatically
    // When users click the email link, Supabase confirms their email
    // This route can serve as a confirmation callback

    const code = request.nextUrl.searchParams.get('code');

    if (code) {
      // If there's an auth code from Supabase, we could exchange it for a session
      // For now, just log it and redirect to login
      console.log('[AUTH] Email verification callback received');
    }

    // Redirect to login page with success message
    return NextResponse.redirect(
      new URL('/auth/login?verified=true', request.url)
    );
  } catch (error) {
    console.error('Verification error:', error);
    return NextResponse.redirect(
      new URL('/auth/login?error=verification_failed', request.url)
    );
  }
}
