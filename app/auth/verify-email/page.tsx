'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { APP_ROUTES } from '@/lib/constants';

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const email = searchParams.get('email');

  const [status, setStatus] = useState<'pending' | 'loading' | 'success' | 'error'>(
    token ? 'loading' : 'pending'
  );
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) return;

    const verify = async () => {
      try {
        const res = await fetch(`/api/auth/verify-email?token=${token}`);
        const data = await res.json();
        if (res.ok) {
          setStatus('success');
          setTimeout(() => router.push(APP_ROUTES.SIGNIN), 2500);
        } else {
          setStatus('error');
          setMessage(data.error || 'Verification failed. Please try again.');
        }
      } catch {
        setStatus('error');
        setMessage('Something went wrong. Please try again.');
      }
    };

    verify();
  }, [token, router]);

  return (
    <div className="auth-page">
      <div className="auth-center">
        <Link href={APP_ROUTES.HOME} className="auth-center-logo">
          <Image src="/pmmy-logo.png" alt="PMMY.com" width={120} height={36} priority />
        </Link>

        <div className="auth-card">

          {/* Pending — no token, just email param (after signup) */}
          {status === 'pending' && (
            <div className="auth-success-box">
              <div className="auth-success-icon">✉</div>
              <div className="auth-success-title">Check your email</div>
              <div className="auth-success-sub">
                We sent a verification link to
                {email && (
                  <> <strong style={{ color: 'rgba(255,255,255,0.75)' }}>{email}</strong></>
                )}
                . Click the link in that email to activate your account.
              </div>
              <div style={{ marginTop: '1.5rem', fontSize: '0.8rem', color: 'rgba(255,255,255,0.28)', lineHeight: 1.6 }}>
                Didn&apos;t receive it? Check your spam folder or{' '}
                <Link href={APP_ROUTES.SIGNUP} style={{ color: 'var(--teal-2)', textDecoration: 'none' }}>
                  try signing up again
                </Link>.
              </div>
            </div>
          )}

          {/* Loading — verifying token */}
          {status === 'loading' && (
            <div className="auth-success-box">
              <div className="auth-success-icon" style={{ fontSize: '0' }}>
                <svg style={{ animation: 'spin 0.9s linear infinite' }} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#5EEAD4" strokeWidth="2.5" strokeLinecap="round">
                  <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
                </svg>
              </div>
              <div className="auth-success-title">Verifying your email</div>
              <div className="auth-success-sub">Just a moment…</div>
            </div>
          )}

          {/* Success */}
          {status === 'success' && (
            <div className="auth-success-box">
              <div className="auth-success-icon">✓</div>
              <div className="auth-success-title">Email verified!</div>
              <div className="auth-success-sub">
                Your account is active. Redirecting you to sign in…
              </div>
              <Link href={APP_ROUTES.SIGNIN} className="auth-btn" style={{ marginTop: '1.5rem', display: 'block', textAlign: 'center', textDecoration: 'none' }}>
                Sign In Now →
              </Link>
            </div>
          )}

          {/* Error */}
          {status === 'error' && (
            <div className="auth-success-box">
              <div className="auth-success-icon" style={{ borderColor: 'rgba(239,68,68,0.35)', background: 'rgba(239,68,68,0.1)', color: '#FCA5A5' }}>
                ✕
              </div>
              <div className="auth-success-title">Verification failed</div>
              <div className="auth-success-sub">{message}</div>
              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.5rem' }}>
                <Link href={APP_ROUTES.SIGNUP} className="auth-btn" style={{ textAlign: 'center', textDecoration: 'none' }}>
                  Create Account
                </Link>
                <Link href={APP_ROUTES.SIGNIN} className="auth-btn auth-btn--ghost" style={{ textAlign: 'center', textDecoration: 'none' }}>
                  Sign In
                </Link>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="auth-shell" />}>
      <VerifyEmailContent />
    </Suspense>
  );
}
