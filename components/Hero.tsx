'use client';

import Link from 'next/link';
import { APP_ROUTES } from '@/lib/constants';
import { CouponWidget } from './CouponWidget';

export function Hero() {
  return (
    <section
      id="hero"
      style={{
        background: '#050F1E',
        minHeight: '100vh',
        display: 'grid',
        gridTemplateColumns: '1fr 420px',
        alignItems: 'center',
        gap: '3rem',
        padding: '100px 5% 80px',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Mesh background */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          background:
            'radial-gradient(ellipse 70% 60% at 70% 40%, rgba(13,148,136,0.13) 0%, transparent 65%), ' +
            'radial-gradient(ellipse 50% 50% at 15% 80%, rgba(245,158,11,0.08) 0%, transparent 60%), ' +
            'radial-gradient(ellipse 40% 40% at 90% 90%, rgba(13,148,136,0.06) 0%, transparent 60%)',
        }}
      />

      {/* Grid overlay */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          backgroundImage:
            'linear-gradient(rgba(13,148,136,0.04) 1px, transparent 1px), ' +
            'linear-gradient(90deg, rgba(13,148,136,0.04) 1px, transparent 1px)',
          backgroundSize: '60px 60px',
          maskImage: 'radial-gradient(ellipse 80% 80% at center, black 20%, transparent 80%)',
        }}
      />

      {/* Left — Hero content */}
      <div style={{ position: 'relative', zIndex: 2 }}>
        {/* Eyebrow */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            background: 'rgba(13,148,136,0.12)',
            border: '1px solid rgba(20,184,166,0.3)',
            borderRadius: '99px',
            padding: '5px 14px 5px 8px',
            marginBottom: '1.8rem',
            animation: 'fadeSlideUp 0.7s ease both',
          }}
        >
          <div
            style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              background: '#14B8A6',
              animation: 'breathe 2s ease-in-out infinite',
              boxShadow: '0 0 8px rgba(20,184,166,0.6)',
            }}
          />
          <span
            style={{
              fontSize: '0.72rem',
              fontWeight: 700,
              color: '#5EEAD4',
              textTransform: 'uppercase',
              letterSpacing: '1.5px',
              fontFamily: 'var(--font-dm-mono, monospace)',
            }}
          >
            Now live in Columbia, MD
          </span>
        </div>

        {/* H1 */}
        <h1
          style={{
            fontFamily: 'var(--font-syne, sans-serif)',
            fontSize: 'clamp(3rem, 5.5vw, 5rem)',
            color: '#FFFFFF',
            lineHeight: 1.05,
            letterSpacing: '-1.5px',
            marginBottom: '1.4rem',
            animation: 'fadeSlideUp 0.7s 0.1s ease both',
          }}
        >
          Find the Best<br />
          <span style={{ position: 'relative', display: 'inline-block' }}>
            Local Deals
            <span
              style={{
                content: '""',
                position: 'absolute',
                bottom: '-2px',
                left: 0,
                right: 0,
                height: '3px',
                background: 'linear-gradient(90deg, #F59E0B, #FCD34D)',
                borderRadius: '99px',
                display: 'block',
              }}
            />
          </span>
          <br />
          <span style={{ color: '#14B8A6' }}>Near You</span>
        </h1>

        {/* Subheading */}
        <p
          style={{
            fontSize: '1.12rem',
            color: 'rgba(255,255,255,0.55)',
            lineHeight: 1.75,
            maxWidth: '500px',
            marginBottom: '2.4rem',
            animation: 'fadeSlideUp 0.7s 0.2s ease both',
          }}
        >
          PMMY connects shoppers with AI-powered coupons from local restaurants, shops, and
          Etsy sellers — all in one place, completely free.
        </p>

        {/* CTA Buttons */}
        <div
          style={{
            display: 'flex',
            gap: '1rem',
            flexWrap: 'wrap',
            marginBottom: '3.2rem',
            animation: 'fadeSlideUp 0.7s 0.3s ease both',
          }}
        >
          <Link
            href="#deals"
            className="btn-primary"
            style={{
              background: '#0D9488',
              color: '#fff',
              padding: '0.9rem 2rem',
              borderRadius: '9px',
              fontWeight: 700,
              fontSize: '0.97rem',
              textDecoration: 'none',
              border: 'none',
              cursor: 'pointer',
              fontFamily: 'var(--font-epilogue, sans-serif)',
              transition: 'all 0.2s',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: '0 6px 28px rgba(13,148,136,0.45)',
            }}
          >
            🔍 Browse Deals Near Me
          </Link>
          <Link
            href="#vendors"
            style={{
              background: 'transparent',
              color: 'rgba(255,255,255,0.8)',
              padding: '0.9rem 2rem',
              borderRadius: '9px',
              fontWeight: 600,
              fontSize: '0.97rem',
              textDecoration: 'none',
              border: '1.5px solid rgba(255,255,255,0.18)',
              transition: 'all 0.2s',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              fontFamily: 'var(--font-epilogue, sans-serif)',
            }}
          >
            Post My Deal Free →
          </Link>
        </div>

        {/* Proof items */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '1.5rem',
            animation: 'fadeSlideUp 0.7s 0.4s ease both',
          }}
        >
          {['Zero cost for businesses', 'AI coupon in 60 seconds', 'New deals every hour'].map(
            (text, i) => (
              <div
                key={i}
                style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '0.85rem', color: 'rgba(255,255,255,0.45)' }}
              >
                <div
                  style={{
                    width: '18px',
                    height: '18px',
                    borderRadius: '50%',
                    background: 'rgba(13,148,136,0.2)',
                    border: '1px solid rgba(13,148,136,0.4)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#5EEAD4',
                    fontSize: '0.6rem',
                    flexShrink: 0,
                  }}
                >
                  ✓
                </div>
                {text}
              </div>
            )
          )}
        </div>
      </div>

      {/* Right — Coupon Widget */}
      <div
        className="hero-widget"
        style={{ position: 'relative', zIndex: 2, animation: 'fadeSlideUp 0.7s 0.2s ease both' }}
      >
        <CouponWidget />
      </div>

      {/* Responsive */}
      <style>{`
        @media (max-width: 1100px) {
          #hero {
            grid-template-columns: 1fr !important;
            padding-top: 120px !important;
          }
          #hero .hero-widget { max-width: 440px; }
        }
      `}</style>
    </section>
  );
}
