import { NextResponse } from 'next/server';
import { signOutVendor } from '@/lib/auth';

export async function POST() {
  try {
    // Sign out with Supabase Auth
    await signOutVendor();

    const response = NextResponse.json(
      { success: true, message: 'Logged out successfully' },
      { status: 200 }
    );

    // Clear Supabase session cookies
    response.cookies.set({
      name: 'sb-access-token',
      value: '',
      httpOnly: true,
      maxAge: 0,
      path: '/',
    });

    response.cookies.set({
      name: 'sb-refresh-token',
      value: '',
      httpOnly: true,
      maxAge: 0,
      path: '/',
    });

    return response;
  } catch (error) {
    console.error('Logout error:', error);
    return NextResponse.json(
      { error: 'Failed to logout' },
      { status: 500 }
    );
  }
}
