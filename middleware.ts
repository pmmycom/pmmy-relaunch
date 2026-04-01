import { NextRequest, NextResponse } from 'next/server';
import { verifyJWT } from '@/lib/auth';

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Check if this is a protected route
  if (pathname.startsWith('/vendors')) {
    // Get the auth token from cookies
    const token = request.cookies.get('authToken')?.value;

    // If no token, redirect to login
    if (!token) {
      return NextResponse.redirect(new URL('/auth/login', request.url));
    }

    // Verify the token
    const payload = verifyJWT(token);
    if (!payload) {
      // Token is invalid or expired, redirect to login
      const response = NextResponse.redirect(new URL('/auth/login', request.url));
      response.cookies.set('authToken', '', { maxAge: 0 });
      return response;
    }

    // Token is valid, proceed
    // You can add the vendor ID to request headers if needed for API routes
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-vendor-id', payload.vendorId);
    requestHeaders.set('x-vendor-email', payload.email);

    return NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/vendors/:path*'],
};
