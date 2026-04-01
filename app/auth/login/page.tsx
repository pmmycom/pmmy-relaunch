'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { APP_ROUTES } from '@/lib/constants';

export default function LoginPage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (!response.ok) {
        if (data.requiresVerification) {
          setError('Please verify your email before logging in.');
        } else {
          setError(data.error || 'Login failed');
        }
        return;
      }

      // Redirect to dashboard
      router.push(APP_ROUTES.DASHBOARD);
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
          <h1 className="font-display text-3xl text-white mt-6 mb-2">Welcome Back</h1>
          <p className="text-white/45">Sign in to your PMMY account.</p>
        </div>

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
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="your@email.com"
              required
              className="w-full bg-white/6 border border-white/12 rounded-lg px-4 py-2.5 text-white placeholder:text-white/25 focus:border-teal/50 focus:bg-white/8 transition-all outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-white/80 mb-2">Password</label>
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="Your password"
              required
              className="w-full bg-white/6 border border-white/12 rounded-lg px-4 py-2.5 text-white placeholder:text-white/25 focus:border-teal/50 focus:bg-white/8 transition-all outline-none"
            />
          </div>

          <div className="text-right">
            <Link
              href={APP_ROUTES.FORGOT_PASSWORD}
              className="text-xs text-teal hover:text-teal-2 transition-colors"
            >
              Forgot password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-teal text-white py-2.5 rounded-lg font-bold transition-all duration-200 hover:bg-teal-2 disabled:opacity-50 disabled:cursor-not-allowed mt-6"
          >
            {isLoading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-6 text-center text-white/45 text-sm">
          Don't have an account?{' '}
          <Link href={APP_ROUTES.SIGNUP} className="text-teal hover:text-teal-2 transition-colors">
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
}
