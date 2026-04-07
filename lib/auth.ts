import { getSupabaseServiceClient, getSupabaseClient } from './supabase';
import { NextRequest } from 'next/server';

/**
 * Sign up a new vendor with Supabase Auth
 * Creates auth user and vendor record (via trigger)
 */
export async function signUpVendor(
  email: string,
  password: string,
  businessName: string,
  category: string,
  location_lat: number | null,
  location_lng: number | null,
  zip_code: string
) {
  const supabase = getSupabaseClient();

  // Sign up with Supabase Auth, passing vendor data in metadata
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/callback?next=/vendors/dashboard`,
      data: {
        businessName,
        category,
        location_lat,
        location_lng,
        zipCode: zip_code,
      },
    },
  });

  if (error) throw error;
  if (!data.user) throw new Error('User creation failed');

  // Explicitly insert vendor record using service role client (don't rely on trigger alone)
  const serviceClient = getSupabaseServiceClient();
  const { error: vendorError } = await serviceClient.from('vendors').insert({
    user_id: data.user.id,
    business_name: businessName,
    category: category as 'restaurant' | 'retail' | 'service' | 'grocery',
    location_lat: location_lat ?? 0,
    location_lng: location_lng ?? 0,
    zip_code,
    is_active: true,
  });

  // Log but don't throw — auth user was created; vendor can be created later
  if (vendorError) {
    console.error('[AUTH] Failed to create vendor record:', vendorError.message);
  }

  return data;
}

/**
 * Sign in a vendor with email and password
 */
export async function signInVendor(email: string, password: string) {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) throw error;
  if (!data.user) throw new Error('Sign in failed');

  // Check if email is verified
  if (!data.user.email_confirmed_at) {
    throw new Error('Email not verified. Please check your email for verification link.');
  }

  return data;
}

/**
 * Sign out the current vendor
 */
export async function signOutVendor() {
  const supabase = getSupabaseClient();

  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

/**
 * Reset password for a vendor email
 * Supabase sends reset email automatically
 */
export async function resetPassword(email: string) {
  const supabase = getSupabaseClient();

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/callback?next=/auth/reset-password`,
  });

  if (error) throw error;
}

/**
 * Get current session from request cookies
 * Used by middleware and API routes to verify authentication
 */
export async function getSessionFromRequest(_request: NextRequest) {
  const supabase = getSupabaseClient();

  // Get session from cookies
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error || !session) {
    return null;
  }

  return session;
}

/**
 * Get vendor profile by user ID
 */
export async function getVendorProfile(userId: string) {
  const supabase = getSupabaseServiceClient();

  const { data, error } = await supabase
    .from('vendors')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw error;
  return data; // null when no vendor record exists yet
}

/**
 * Generate a random coupon code
 * Still needed for deal creation
 */
export function generateCouponCode(businessName: string): string {
  const initials = businessName
    .trim()
    .split(/\s+/)
    .map((w) => w[0] || '')
    .join('')
    .toUpperCase()
    .slice(0, 2)
    .padEnd(2, 'X');

  const suffix = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `PMMY-${initials}${suffix}`;
}
