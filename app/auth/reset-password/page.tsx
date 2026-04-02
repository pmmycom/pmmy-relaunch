'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { createBrowserClient } from '@supabase/ssr';
import { APP_ROUTES } from '@/lib/constants';

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  useEffect(() => {
    // Supabase puts the user in a temporary session when they click the reset link
    // We just need to verify they are in that session before showing the form
    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        setSessionReady(true);
      } else {
        setError('Invalid or expired reset link. Please request a new one.');
      }
    };

    checkSession();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setIsLoading(true);

    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });

      if (updateError) {
        setError(updateError.message);
        return;
      }

      setSuccess(true);

      // Sign out to clear the reset session, then redirect to login
      await supabase.auth.signOut();
      setTimeout(() => router.push(`${APP_ROUTES.SIGNIN}?reset=success`), 2500);
    } catch (err) {
      setError('An error occurred. Please try again.');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-navy flex items-center justify-center px-4">
        <div className="w-full max-w-md text-center">
          <div className="w-16 h-16 bg-teal/20 rounded-full flex items-center justify-center mx-auto mb-6">
            <svg className="w-8 h-8 text-teal" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h1 className="font-display text-3xl text-white mb-3">Password Updated</h1>
          <p className="text-white/55 mb-6">Your password has been changed successfully. Redirecting to login...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-navy flex items-center justify-center px-4 pt-20">
      <div className="w-full max-w-md">
        <div className="mb-8">
          <Link href={APP_ROUTES.HOME} className="font-display text-2xl text-white">
            PMMY<span className="text-teal-2">.</span>
          </Link>
          <h1 className="font-display text-3xl text-white mt-6 mb-2">Set New Password</h1>
          <p className="text-white/45">Enter your new password below.</p>
        </div>

        {error && !sessionReady && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-3 rounded-lg text-sm mb-6">
            {error}
            <div className="mt-3">
              <Link href={APP_ROUTES.FORGOT_PASSWORD} className="text-teal hover:underline">
                Request a new reset link
              </Link>
            </div>
          </div>
        )}

        {sessionReady && (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-3 rounded-lg text-sm">
                {error}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-white/80 mb-2">New Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                required
                minLength={8}
                className="w-full bg-white/6 border border-white/12 rounded-lg px-4 py-2.5 text-white placeholder:text-white/25 focus:border-teal/50 focus:bg-white/8 transition-all outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-white/80 mb-2">Confirm New Password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat your new password"
                required
                minLength={8}
                className="w-full bg-white/6 border border-white/12 rounded-lg px-4 py-2.5 text-white placeholder:text-white/25 focus:border-teal/50 focus:bg-white/8 transition-all outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-teal text-white py-2.5 rounded-lg font-bold transition-all duration-200 hover:bg-teal-2 disabled:opacity-50 disabled:cursor-not-allowed mt-6"
            >
              {isLoading ? 'Updating password...' : 'Update Password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-navy" />}>
      <ResetPasswordContent />
    </Suspense>
  );
}
