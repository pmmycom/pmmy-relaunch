'use client';

import Link from 'next/link';
import { APP_ROUTES } from '@/lib/constants';
import { CouponWidget } from './CouponWidget';

export function Hero() {
  return (
    <section
      className="hero-section relative min-h-screen bg-navy overflow-hidden"
      style={{
        display: 'grid',
        gridTemplateColumns: '1fr 420px',
        alignItems: 'center',
        gap: '3rem',
        padding: '100px 5% 80px',
      }}
    >
      {/* Mesh background */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 70% 60% at 70% 40%, rgba(13,148,136,0.13) 0%, transparent 65%), ' +
            'radial-gradient(ellipse 50% 50% at 15% 80%, rgba(245,158,11,0.08) 0%, transparent 60%), ' +
            'radial-gradient(ellipse 40% 40% at 90% 90%, rgba(13,148,136,0.06) 0%, transparent 60%)',
        }}
      />

      {/* Grid overlay */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(rgba(13,148,136,0.04) 1px, transparent 1px), ' +
            'linear-gradient(90deg, rgba(13,148,136,0.04) 1px, transparent 1px)',
          backgroundSize: '60px 60px',
          maskImage: 'radial-gradient(ellipse 80% 80% at center, black 20%, transparent 80%)',
        }}
      />

      {/* Left — Hero content */}
      <div className="relative z-10">
        {/* Eyebrow */}
        <div
          className="inline-flex items-center gap-2 mb-7"
          style={{
            background: 'rgba(13,148,136,0.12)',
            border: '1px solid rgba(20,184,166,0.3)',
            borderRadius: '99px',
            padding: '5px 14px 5px 8px',
            animation: 'fadeSlideUp 0.7s ease both',
          }}
        >
          <div
            className="w-2 h-2 rounded-full flex-shrink-0"
            style={{
              background: '#14B8A6',
              animation: 'breathe 2s ease-in-out infinite',
              boxShadow: '0 0 8px rgba(20,184,166,0.6)',
            }}
          />
          <span className="font-mono text-[0.72rem] font-bold text-teal-3 uppercase tracking-[1.5px]">
            Now live in Columbia, MD
          </span>
        </div>

        {/* H1 */}
        <h1
          className="font-display text-white leading-[1.05] tracking-[-1.5px] mb-5"
          style={{
            fontSize: 'clamp(3rem, 5.5vw, 5rem)',
            animation: 'fadeSlideUp 0.7s 0.1s ease both',
          }}
        >
          Find the Best<br />
          <span className="relative inline-block">
            Local Deals
            <span
              className="absolute left-0 right-0 rounded-full"
              style={{
                bottom: '-2px',
                height: '3px',
                background: 'linear-gradient(90deg, #F59E0B, #FCD34D)',
              }}
            />
          </span>
          <br />
          <span style={{ color: '#14B8A6' }}>Near You</span>
        </h1>

        {/* Sub */}
        <p
          className="text-[1.12rem] text-white/55 leading-[1.75] max-w-[500px] mb-10"
          style={{ animation: 'fadeSlideUp 0.7s 0.2s ease both' }}
        >
          PMMY connects shoppers with AI-powered coupons from local restaurants, shops, and
          Etsy sellers — all in one place, completely free.
        </p>

        {/* CTAs */}
        <div
          className="flex flex-wrap gap-4 mb-12"
          style={{ animation: 'fadeSlideUp 0.7s 0.3s ease both' }}
        >
          <Link
            href="#deals"
            className="inline-flex items-center gap-2 bg-teal text-white font-bold text-[0.97rem] rounded-[9px] relative overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:bg-teal-2"
            style={{
              padding: '0.9rem 2rem',
              boxShadow: '0 6px 28px rgba(13,148,136,0.45)',
            }}
          >
            🔍 Browse Deals Near Me
          </Link>
          <Link
            href="#vendors"
            className="inline-flex items-center gap-2 bg-transparent text-white/80 font-semibold text-[0.97rem] rounded-[9px] transition-all duration-200 hover:border-white/50 hover:text-white hover:bg-white/4"
            style={{
              padding: '0.9rem 2rem',
              border: '1.5px solid rgba(255,255,255,0.18)',
            }}
          >
            Post My Deal Free →
          </Link>
        </div>

        {/* Proof items */}
        <div
          className="flex flex-wrap gap-6"
          style={{ animation: 'fadeSlideUp 0.7s 0.4s ease both' }}
        >
          {['Zero cost for businesses', 'AI coupon in 60 seconds', 'New deals every hour'].map(
            (text, i) => (
              <div key={i} className="flex items-center gap-[7px] text-[0.85rem] text-white/45">
                <div
                  className="w-[18px] h-[18px] rounded-full flex items-center justify-center text-[0.6rem] text-teal-3 flex-shrink-0"
                  style={{
                    background: 'rgba(13,148,136,0.2)',
                    border: '1px solid rgba(13,148,136,0.4)',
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
        className="hero-widget relative z-10"
        style={{ animation: 'fadeSlideUp 0.7s 0.2s ease both' }}
      >
        <CouponWidget />
      </div>
    </section>
  );
}
