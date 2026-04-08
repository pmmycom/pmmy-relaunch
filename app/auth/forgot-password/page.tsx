'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { APP_ROUTES } from '@/lib/constants';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      if (res.ok) {
        setSubmitted(true);
      } else {
        const data = await res.json();
        setError(data.error || 'Failed to send reset link.');
      }
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-center">
        <Link href={APP_ROUTES.HOME} className="auth-center-logo">
          <Image src="/pmmy-logo.png" alt="PMMY.com" width={180} height={54} priority />
        </Link>

        <div className="auth-card">
          {submitted ? (
            <div className="auth-success-box">
              <div className="auth-success-icon">✉</div>
              <div className="auth-success-title">Check your inbox</div>
              <div className="auth-success-sub">
                If an account with <strong style={{ color: 'rgba(255,255,255,0.7)' }}>{email}</strong> exists,
                we&apos;ve sent a password reset link. It may take a minute to arrive.
              </div>
              <p className="auth-footer-text" style={{ marginTop: '1.5rem' }}>
                <Link href={APP_ROUTES.SIGNIN}>Back to sign in</Link>
              </p>
            </div>
          ) : (
            <>
              <div className="auth-card-title">Reset password</div>
              <div className="auth-card-sub">
                Enter your email and we&apos;ll send you a link to create a new password.
              </div>

              {error && <div className="auth-error">{error}</div>}

              <form onSubmit={handleSubmit}>
                <div className="auth-field">
                  <label className="auth-label">Email</label>
                  <input
                    className="auth-input" type="email"
                    value={email} onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com" required autoComplete="email"
                  />
                </div>

                <button className="auth-btn" type="submit" disabled={isLoading}>
                  {isLoading ? 'Sending…' : 'Send Reset Link →'}
                </button>
              </form>

              <p className="auth-footer-text">
                Remembered it? <Link href={APP_ROUTES.SIGNIN}>Sign in</Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
