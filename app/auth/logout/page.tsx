'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { APP_ROUTES } from '@/lib/constants';

export default function LogoutPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogout = async () => {
    setError('');
    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/logout', { method: 'POST' });
      if (res.ok) {
        router.push(APP_ROUTES.SIGNIN);
      } else {
        const data = await res.json();
        setError(data.error || 'Logout failed. Please try again.');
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
          <Image src="/pmmy-logo.png" alt="PMMY.com" width={120} height={36} priority />
        </Link>

        <div className="auth-card">
          <div style={{ textAlign: 'center', padding: '0.5rem 0 1.5rem' }}>
            <div className="auth-success-icon" style={{ marginBottom: '1.25rem' }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#5EEAD4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </div>
            <div className="auth-card-title">Sign out?</div>
            <div className="auth-card-sub" style={{ textAlign: 'center' }}>
              You&apos;ll be returned to the sign-in page.
            </div>
          </div>

          {error && <div className="auth-error">{error}</div>}

          <button
            className="auth-btn auth-btn--danger"
            onClick={handleLogout}
            disabled={isLoading}
          >
            {isLoading ? 'Signing out…' : 'Yes, Sign Me Out'}
          </button>

          <button
            className="auth-btn auth-btn--ghost"
            onClick={() => router.back()}
            disabled={isLoading}
            style={{ marginTop: '0.625rem' }}
          >
            Cancel
          </button>

          <p className="auth-footer-text">
            Go to <Link href={APP_ROUTES.DASHBOARD}>dashboard</Link> · <Link href={APP_ROUTES.HOME}>home</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
