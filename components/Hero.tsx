'use client';

import Link from 'next/link';
import { APP_ROUTES } from '@/lib/constants';
import { CouponWidget } from './CouponWidget';

export function Hero() {
  return (
    <section id="hero" className="hero">
      <div className="hero-mesh" />
      <div className="hero-grid-overlay" />

      {/* Left — content */}
      <div className="hero-content">
        <div className="hero-eyebrow">
          <div className="eyebrow-dot" />
          <span className="eyebrow-text">Now live in Columbia, MD</span>
        </div>

        <h1 className="hero-h1">
          Find the Best<br />
          <span className="underline-word">Local Deals</span><br />
          <span className="hero-h1-accent">Near You</span>
        </h1>

        <p className="hero-sub">
          PMMY connects shoppers with AI-powered coupons from local restaurants, shops, and
          Etsy sellers — all in one place, completely free.
        </p>

        <div className="hero-actions">
          <Link href="#deals" className="btn-primary">🔍 Browse Deals Near Me</Link>
          <Link href="#vendors" className="btn-ghost">Post My Deal Free →</Link>
        </div>

        <div className="hero-proof">
          {['Zero cost for businesses', 'AI coupon in 60 seconds', 'New deals every hour'].map((text) => (
            <div key={text} className="proof-item">
              <div className="proof-check">✓</div>
              {text}
            </div>
          ))}
        </div>
      </div>

      {/* Right — widget */}
      <div className="hero-widget">
        <CouponWidget />
      </div>
    </section>
  );
}
