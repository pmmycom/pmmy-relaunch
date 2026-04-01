'use client';

import Link from 'next/link';
import { APP_ROUTES } from '@/lib/constants';
import { CouponWidget } from './CouponWidget';

export function Hero() {
  return (
    <section
      className="hero relative min-h-screen bg-navy overflow-hidden pt-20 px-[5%] flex items-center isolate"
    >
      {/* Mesh background gradients */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 70% 60% at 70% 40%, rgba(13, 148, 136, 0.13) 0%, transparent 65%), ' +
            'radial-gradient(ellipse 50% 50% at 15% 80%, rgba(245, 158, 11, 0.08) 0%, transparent 60%), ' +
            'radial-gradient(ellipse 40% 40% at 90% 90%, rgba(13, 148, 136, 0.06) 0%, transparent 60%)',
        }}
      />

      {/* Grid overlay */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(rgba(13, 148, 136, 0.04) 1px, transparent 1px), ' +
            'linear-gradient(90deg, rgba(13, 148, 136, 0.04) 1px, transparent 1px)',
          backgroundSize: '60px 60px',
          maskImage:
            'radial-gradient(ellipse 80% 80% at center, black 20%, transparent 80%)',
        }}
      />

      {/* Content */}
      <div className="relative z-10 max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-8 items-center py-12">
        {/* Left side - Hero content */}
        <div className="hero-content">
          {/* Eyebrow */}
          <div
            className="inline-flex items-center gap-2 mb-6 animate-fade-slide-up"
            style={{
              background: 'rgba(13, 148, 136, 0.12)',
              border: '1px solid rgba(20, 184, 166, 0.3)',
              borderRadius: '99px',
              padding: '5px 14px 5px 8px',
              animation: 'fadeSlideUp 0.7s ease both',
            }}
          >
            <div
              className="w-2 h-2 rounded-full"
              style={{
                background: '#14B8A6',
                animation: 'breathe 2s ease-in-out infinite',
                boxShadow: '0 0 8px rgba(20, 184, 166, 0.6)',
              }}
            />
            <span className="text-xs font-bold text-teal-3 uppercase tracking-wider font-mono">
              Now live in Columbia, MD
            </span>
          </div>

          {/* Heading */}
          <h1
            className="font-display text-5xl md:text-6xl lg:text-5xl xl:text-6xl text-white leading-tight tracking-tight mb-5 animate-fade-slide-up"
            style={{ animation: 'fadeSlideUp 0.7s 0.1s ease both' }}
          >
            Find the Best<br />
            <span className="relative inline-block">
              Local Deals
              <span
                className="absolute bottom-1 left-0 right-0 h-1 rounded-full"
                style={{
                  background: 'linear-gradient(90deg, #F59E0B, #FCD34D)',
                }}
              />
            </span>
            <br />
            <span className="text-teal-2">Near You</span>
          </h1>

          {/* Subheading */}
          <p
            className="text-lg text-white/55 leading-relaxed max-w-xl mb-6 animate-fade-slide-up"
            style={{ animation: 'fadeSlideUp 0.7s 0.2s ease both' }}
          >
            PMMY connects shoppers with AI-powered coupons from local restaurants, shops, and
            Etsy sellers — all in one place, completely free.
          </p>

          {/* CTA Buttons */}
          <div
            className="flex flex-wrap gap-4 mb-8 animate-fade-slide-up"
            style={{ animation: 'fadeSlideUp 0.7s 0.3s ease both' }}
          >
            <Link
              href="#deals"
              className="inline-flex items-center gap-2 bg-teal text-white px-8 py-3 rounded-xl font-bold text-base transition-all duration-200 hover:bg-teal-2 hover:-translate-y-1 shadow-teal-glow hover:shadow-teal-glow-lg relative overflow-hidden"
            >
              <span>🔍</span> Browse Deals Near Me
            </Link>
            <Link
              href="#vendors"
              className="inline-flex items-center gap-2 bg-transparent text-white border-2 border-white/18 px-8 py-3 rounded-xl font-semibold text-base transition-all duration-200 hover:border-white/50 hover:bg-white/4"
            >
              Post My Deal Free →
            </Link>
          </div>

          {/* Trust proofs */}
          <div
            className="flex flex-wrap gap-6 animate-fade-slide-up"
            style={{ animation: 'fadeSlideUp 0.7s 0.4s ease both' }}
          >
            {[
              'Zero cost for businesses',
              'AI coupon in 60 seconds',
              'New deals every hour',
            ].map((proof, i) => (
              <div key={i} className="flex items-center gap-2 text-white/45 text-sm">
                <div
                  className="w-4.5 h-4.5 rounded-full flex items-center justify-center text-xs text-teal-3 flex-shrink-0"
                  style={{
                    background: 'rgba(13, 148, 136, 0.2)',
                    border: '1px solid rgba(13, 148, 136, 0.4)',
                  }}
                >
                  ✓
                </div>
                {proof}
              </div>
            ))}
          </div>
        </div>

        {/* Right side - Coupon Widget */}
        <div className="hidden lg:block">
          <CouponWidget />
        </div>
      </div>

      {/* Mobile CouponWidget */}
      <div className="lg:hidden mt-12 px-4">
        <CouponWidget />
      </div>
    </section>
  );
}
