'use client';

import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createBrowserClient } from '@supabase/ssr';

function CallbackHandler() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    const handle = async () => {
      const code = searchParams.get('code');
      const next = searchParams.get('next') ?? '/vendors/dashboard';

      // PKCE flow — code arrives as a query param
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (!error) {
          router.replace(next);
          return;
        }
      }

      // Implicit flow — tokens arrive in the URL hash fragment (server can't read these)
      const hash = window.location.hash.slice(1);
      if (hash) {
        const params = new URLSearchParams(hash);
        const accessToken = params.get('access_token');
        const refreshToken = params.get('refresh_token');
        const type = params.get('type');

        if (accessToken && refreshToken) {
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (!error) {
            router.replace(type === 'recovery' ? '/auth/reset-password' : '/vendors/dashboard');
            return;
          }
        }
      }

      router.replace('/auth/login?error=auth_failed');
    };

    handle();
  }, [router, searchParams]);

  return (
    <div className="auth-page">
      <div className="auth-center">
        <div className="auth-card">
          <div className="auth-success-box">
            <div className="auth-success-icon" style={{ fontSize: 0 }}>
              <svg style={{ animation: 'spin 0.9s linear infinite' }} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#5EEAD4" strokeWidth="2.5" strokeLinecap="round">
                <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
              </svg>
            </div>
            <div className="auth-success-title">Completing sign-in…</div>
            <div className="auth-success-sub">You&apos;ll be redirected in a moment.</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CallbackPage() {
  return (
    <Suspense fallback={<div className="auth-shell" />}>
      <CallbackHandler />
    </Suspense>
  );
}
