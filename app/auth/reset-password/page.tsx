'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { createBrowserClient } from '@supabase/ssr';
import { APP_ROUTES } from '@/lib/constants';

function ResetPasswordContent() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState<'checking' | 'ready' | 'invalid' | 'success'>('checking');
  const [isLoading, setIsLoading] = useState(false);

  // Stable client ref — avoids re-creating on every render
  const supabaseRef = useRef(
    createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )
  );

  useEffect(() => {
    supabaseRef.current.auth.getSession().then(({ data: { session } }) => {
      setStatus(session ? 'ready' : 'invalid');
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    try {
      const { error: updateError } = await supabaseRef.current.auth.updateUser({ password });
      if (updateError) {
        setError(updateError.message);
        return;
      }
      setStatus('success');
      await supabaseRef.current.auth.signOut();
      setTimeout(() => router.push(`${APP_ROUTES.SIGNIN}?reset=success`), 2500);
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
          <Image src="/pmmy-logo.png" alt="PMMY.com" width={120} height={36} priority />
        </Link>

        <div className="auth-card">

          {/* Checking session */}
          {status === 'checking' && (
            <div className="auth-success-box">
              <div className="auth-success-icon" style={{ fontSize: 0 }}>
                <svg style={{ animation: 'spin 0.9s linear infinite' }} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#5EEAD4" strokeWidth="2.5" strokeLinecap="round">
                  <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
                </svg>
              </div>
              <div className="auth-success-title">Verifying link…</div>
            </div>
          )}

          {/* Invalid / expired link */}
          {status === 'invalid' && (
            <div className="auth-success-box">
              <div className="auth-success-icon" style={{ borderColor: 'rgba(239,68,68,0.35)', background: 'rgba(239,68,68,0.1)' }}>
                ✕
              </div>
              <div className="auth-success-title">Link expired</div>
              <div className="auth-success-sub">
                This reset link is invalid or has expired. Request a new one and try again.
              </div>
              <Link
                href={APP_ROUTES.FORGOT_PASSWORD}
                className="auth-btn"
                style={{ display: 'block', textAlign: 'center', textDecoration: 'none', marginTop: '1.5rem' }}
              >
                Request New Link →
              </Link>
            </div>
          )}

          {/* Success */}
          {status === 'success' && (
            <div className="auth-success-box">
              <div className="auth-success-icon">✓</div>
              <div className="auth-success-title">Password updated!</div>
              <div className="auth-success-sub">
                Your password has been changed. Redirecting you to sign in…
              </div>
            </div>
          )}

          {/* Form */}
          {status === 'ready' && (
            <>
              <div className="auth-card-title">Set new password</div>
              <div className="auth-card-sub">Choose a strong password for your account.</div>

              {error && <div className="auth-error">{error}</div>}

              <form onSubmit={handleSubmit}>
                <div className="auth-field">
                  <label className="auth-label">New Password</label>
                  <input
                    className="auth-input"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    required
                    minLength={8}
                    autoComplete="new-password"
                  />
                  <div className="auth-input-hint">Minimum 8 characters</div>
                </div>

                <div className="auth-field">
                  <label className="auth-label">Confirm Password</label>
                  <input
                    className="auth-input"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat your new password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                  />
                </div>

                <button className="auth-btn" type="submit" disabled={isLoading}>
                  {isLoading ? 'Updating…' : 'Update Password →'}
                </button>
              </form>

              <p className="auth-footer-text">
                <Link href={APP_ROUTES.SIGNIN}>Back to sign in</Link>
              </p>
            </>
          )}

        </div>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="auth-shell" />}>
      <ResetPasswordContent />
    </Suspense>
  );
}
