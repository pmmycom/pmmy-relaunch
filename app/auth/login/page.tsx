'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { APP_ROUTES } from '@/lib/constants';

export default function LoginPage() {
  const router = useRouter();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const set = (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((p) => ({ ...p, [e.target.name]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(
          data.requiresVerification
            ? 'Please verify your email before signing in. Check your inbox.'
            : data.error || 'Invalid email or password.'
        );
        return;
      }
      router.push(APP_ROUTES.DASHBOARD);
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-layout">

        {/* Left — brand */}
        <div className="auth-brand">
          <Link href={APP_ROUTES.HOME} className="auth-brand-logo">
            <Image src="/pmmy-logo.png" alt="PMMY.com" width={200} height={60} priority />
          </Link>
          <h1 className="auth-brand-h">Welcome back<br />to PMMY.</h1>
          <p className="auth-brand-sub">
            Sign in to manage your deals, track redemptions, and grow your local customer base.
          </p>
          <div className="auth-perks">
            {[
              'View real-time redemption analytics',
              'Post and manage your active deals',
              'Update your AI-generated coupons',
              'Connect your Etsy or Shopify store',
            ].map((p) => (
              <div key={p} className="auth-perk">
                <div className="auth-perk-icon">→</div>
                {p}
              </div>
            ))}
          </div>
        </div>

        {/* Right — form */}
        <div className="auth-card">
          <div className="auth-card-title">Sign in</div>
          <div className="auth-card-sub">Access your vendor dashboard</div>

          {error && <div className="auth-error">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="auth-field">
              <label className="auth-label">Email</label>
              <input
                className="auth-input" type="email" name="email"
                value={form.email} onChange={set}
                placeholder="you@example.com" required autoComplete="email"
              />
            </div>

            <div className="auth-field">
              <label className="auth-label">Password</label>
              <input
                className="auth-input" type="password" name="password"
                value={form.password} onChange={set}
                placeholder="Your password" required autoComplete="current-password"
              />
            </div>

            <div className="auth-forgot">
              <Link href={APP_ROUTES.FORGOT_PASSWORD}>Forgot password?</Link>
            </div>

            <button className="auth-btn" type="submit" disabled={isLoading}>
              {isLoading ? 'Signing in…' : 'Sign In →'}
            </button>
          </form>

          <p className="auth-footer-text">
            Don&apos;t have an account? <Link href={APP_ROUTES.SIGNUP}>Create one free</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
