'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function AdminLogin() {
  const router = useRouter();
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (res.ok) {
        router.push('/admin');
      } else {
        const j = await res.json().catch(() => ({}));
        setError(j.error || 'Invalid credentials');
      }
    } catch {
      setError('Network error — try again');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{
      minHeight: '100vh',
      background: '#080D14',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: "'Space Grotesk', system-ui, sans-serif",
      padding: 24,
    }}>
      <div style={{ width: '100%', maxWidth: 400 }}>

        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 40 }}>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#fff', letterSpacing: '-1px' }}>
            PMM<span style={{ color: '#00D4B8' }}>Y</span>
          </div>
          <div style={{ fontSize: '0.65rem', color: 'rgba(255,255,255,0.3)', letterSpacing: '3px', marginTop: 4, fontFamily: 'monospace' }}>
            ADMIN PORTAL
          </div>
        </div>

        {/* Card */}
        <div style={{
          background: '#0D1520',
          border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: 16,
          padding: 32,
        }}>
          <div style={{ fontSize: '1.15rem', fontWeight: 700, color: '#fff', marginBottom: 6 }}>
            Sign in to Admin
          </div>
          <div style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.35)', marginBottom: 28, fontFamily: 'monospace' }}>
            Analytics & reporting access
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.7rem', color: 'rgba(255,255,255,0.4)', fontFamily: 'monospace', letterSpacing: '1px', marginBottom: 7 }}>
                EMAIL
              </label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                autoComplete="email"
                placeholder="admin@pmmy.com"
                style={{
                  width: '100%',
                  background: '#080D14',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: 8,
                  padding: '11px 14px',
                  fontSize: '0.9rem',
                  color: '#fff',
                  outline: 'none',
                  fontFamily: "'Space Grotesk', system-ui, sans-serif",
                  boxSizing: 'border-box',
                }}
                onFocus={e => (e.currentTarget.style.borderColor = '#00D4B8')}
                onBlur={e => (e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)')}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.7rem', color: 'rgba(255,255,255,0.4)', fontFamily: 'monospace', letterSpacing: '1px', marginBottom: 7 }}>
                PASSWORD
              </label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                placeholder="••••••••"
                style={{
                  width: '100%',
                  background: '#080D14',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: 8,
                  padding: '11px 14px',
                  fontSize: '0.9rem',
                  color: '#fff',
                  outline: 'none',
                  fontFamily: "'Space Grotesk', system-ui, sans-serif",
                  boxSizing: 'border-box',
                }}
                onFocus={e => (e.currentTarget.style.borderColor = '#00D4B8')}
                onBlur={e => (e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)')}
              />
            </div>

            {error && (
              <div style={{
                background: 'rgba(255,77,109,0.1)',
                border: '1px solid rgba(255,77,109,0.25)',
                borderRadius: 8,
                padding: '10px 14px',
                fontSize: '0.78rem',
                color: '#FF4D6D',
                fontFamily: 'monospace',
              }}>
                ⚠ {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              style={{
                marginTop: 4,
                padding: '12px',
                background: loading ? 'rgba(0,212,184,0.5)' : '#00D4B8',
                color: '#080D14',
                border: 'none',
                borderRadius: 8,
                fontSize: '0.9rem',
                fontWeight: 700,
                cursor: loading ? 'not-allowed' : 'pointer',
                transition: 'all 0.15s',
                fontFamily: "'Space Grotesk', system-ui, sans-serif",
              }}
            >
              {loading ? '⟳ Signing in…' : 'Sign In'}
            </button>
          </form>
        </div>

        <div style={{ textAlign: 'center', marginTop: 20, fontSize: '0.65rem', color: 'rgba(255,255,255,0.15)', fontFamily: 'monospace', letterSpacing: '1px' }}>
          PMMY.COM ADMIN — RESTRICTED ACCESS
        </div>
      </div>
    </div>
  );
}
