'use client';

import { Suspense } from 'react';
import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { APP_ROUTES } from '@/lib/constants';

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const email = searchParams.get('email');

  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token && !email) {
      setStatus('error');
      setMessage('No verification token or email provided.');
      return;
    }

    const verifyEmail = async () => {
      if (token) {
        try {
          const response = await fetch(`/api/auth/verify-email?token=${token}`);
          const data = await response.json();

          if (response.ok) {
            setStatus('success');
            setMessage('Email verified successfully! You can now log in.');
            setTimeout(() => router.push(APP_ROUTES.SIGNIN), 2000);
          } else {
            setStatus('error');
            setMessage(data.error || 'Verification failed. Please try again.');
          }
        } catch (error) {
          setStatus('error');
          setMessage('An error occurred during verification.');
          console.error(error);
        }
      }
    };

    verifyEmail();
  }, [token, email, router]);

  return (
    <div className="min-h-screen bg-navy flex items-center justify-center px-4 pt-20">
      <div className="w-full max-w-md text-center">
        <Link href={APP_ROUTES.HOME} className="inline-block font-display text-2xl text-white mb-8">
          PMMY<span className="text-teal-2">.</span>
        </Link>

        <div className="bg-white/4 border border-white/10 rounded-lg p-8">
          {status === 'loading' && (
            <>
              <div className="inline-block w-12 h-12 border-4 border-white/20 border-t-teal rounded-full animate-spin mb-4" />
              <h1 className="font-display text-2xl text-white mb-2">Verifying Email</h1>
              <p className="text-white/45">Please wait while we verify your email address...</p>
            </>
          )}

          {status === 'success' && (
            <>
              <div className="text-4xl mb-4">✓</div>
              <h1 className="font-display text-2xl text-white mb-2">Email Verified!</h1>
              <p className="text-white/45 mb-6">
                Your email has been verified. Redirecting you to sign in...
              </p>
              <Link
                href={APP_ROUTES.SIGNIN}
                className="inline-block bg-teal text-white px-6 py-2 rounded-lg font-bold transition-all hover:bg-teal-2"
              >
                Go to Sign In
              </Link>
            </>
          )}

          {status === 'error' && (
            <>
              <div className="text-4xl mb-4">✕</div>
              <h1 className="font-display text-2xl text-white mb-2">Verification Failed</h1>
              <p className="text-white/45 mb-6">{message}</p>
              <div className="space-x-3">
                <Link
                  href={APP_ROUTES.SIGNUP}
                  className="inline-block bg-teal text-white px-6 py-2 rounded-lg font-bold transition-all hover:bg-teal-2"
                >
                  Create New Account
                </Link>
                <Link
                  href={APP_ROUTES.SIGNIN}
                  className="inline-block bg-white/10 text-white px-6 py-2 rounded-lg font-bold transition-all hover:bg-white/20 border border-white/20"
                >
                  Sign In
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-navy" />}>
      <VerifyEmailContent />
    </Suspense>
  );
}
