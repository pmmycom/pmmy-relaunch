'use client';

import { useState } from 'react';
import Link from 'next/link';
import { APP_ROUTES } from '@/lib/constants';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      if (response.ok) {
        setIsSubmitted(true);
      } else {
        const data = await response.json();
        setError(data.error || 'Failed to submit request');
      }
    } catch (err) {
      setError('An error occurred. Please try again.');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-navy flex items-center justify-center px-4 pt-20">
      <div className="w-full max-w-md">
        <div className="mb-8">
          <Link href={APP_ROUTES.HOME} className="font-display text-2xl text-white">
            PMMY<span className="text-teal-2">.</span>
          </Link>
          <h1 className="font-display text-3xl text-white mt-6 mb-2">Reset Password</h1>
          <p className="text-white/45">
            {isSubmitted
              ? 'Check your email for instructions'
              : 'Enter your email and we\'ll send you a link to reset your password.'}
          </p>
        </div>

        {!isSubmitted ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-3 rounded-lg text-sm">
                {error}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-white/80 mb-2">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your@email.com"
                required
                className="w-full bg-white/6 border border-white/12 rounded-lg px-4 py-2.5 text-white placeholder:text-white/25 focus:border-teal/50 focus:bg-white/8 transition-all outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-teal text-white py-2.5 rounded-lg font-bold transition-all duration-200 hover:bg-teal-2 disabled:opacity-50 disabled:cursor-not-allowed mt-6"
            >
              {isLoading ? 'Sending...' : 'Send Reset Link'}
            </button>
          </form>
        ) : (
          <div className="bg-white/4 border border-white/10 rounded-lg p-8 text-center">
            <div className="text-4xl mb-4">✓</div>
            <p className="text-white/70 mb-6">
              If an account with that email exists, we've sent a password reset link. Please check
              your email.
            </p>
          </div>
        )}

        <p className="mt-6 text-center text-white/45 text-sm">
          Remember your password?{' '}
          <Link href={APP_ROUTES.SIGNIN} className="text-teal hover:text-teal-2 transition-colors">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
