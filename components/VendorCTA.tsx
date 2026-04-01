'use client';

import Link from 'next/link';
import { APP_ROUTES, VENDOR_PERKS, PRICING_TIERS } from '@/lib/constants';

export function VendorCTA() {
  return (
    <section className="py-24 px-[5%] bg-navy relative overflow-hidden" id="vendors">
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 70% 70% at 50% 50%, rgba(13, 148, 136, 0.08) 0%, transparent 70%)',
        }}
      />

      <div className="max-w-6xl mx-auto relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-20 items-center">
        <div>
          <span className="inline-block font-mono text-xs font-medium text-teal-3 uppercase tracking-wider mb-2">
            For Business Owners
          </span>
          <h2 className="reveal font-display text-4xl md:text-5xl text-white tracking-tight leading-tight mb-2">
            Start Reaching<br />Local Customers<br />For Free
          </h2>
          <p className="reveal text-lg text-white/45 leading-relaxed mb-8">
            No credit card. No design skills. No ad budget required. Your first deal goes live in
            under 5 minutes.
          </p>

          <div className="reveal space-y-3 mb-8">
            {VENDOR_PERKS.map((perk, i) => (
              <div key={i} className="flex items-center gap-3 text-white/70">
                <div
                  className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 text-xs text-teal-3 font-bold"
                  style={{
                    background: 'rgba(13, 148, 136, 0.2)',
                    border: '1px solid rgba(13, 148, 136, 0.4)',
                  }}
                >
                  ✓
                </div>
                <span className="text-sm">{perk}</span>
              </div>
            ))}
          </div>

          <Link
            href={APP_ROUTES.SIGNUP}
            className="reveal inline-block bg-teal text-white px-8 py-3 rounded-lg font-bold text-base transition-all duration-200 hover:bg-teal-2 hover:-translate-y-1 shadow-teal-glow hover:shadow-teal-glow-lg"
          >
            Post My First Deal Free →
          </Link>
        </div>

        {/* Pricing Stack */}
        <div className="reveal space-y-3">
          {PRICING_TIERS.map((tier) => (
            <div
              key={tier.tier}
              className={`rounded-2xl p-5 transition-all duration-300 ${
                tier.featured
                  ? 'bg-teal/10 border-2 border-teal shadow-lg'
                  : 'bg-white/4 border border-white/10 hover:border-teal/30 hover:bg-teal/5'
              }`}
            >
              <div className="flex items-center gap-5">
                <div>
                  <div className="font-display text-sm font-semibold text-white min-w-fit">
                    {tier.tier}
                  </div>
                </div>
                <div>
                  <div className="font-display text-2xl text-white tracking-tight font-semibold min-w-fit">
                    ${tier.price} <span className="text-xs text-white/35 font-body">/mo</span>
                  </div>
                </div>
                {tier.popular && (
                  <span className="ml-auto bg-teal text-navy text-xs font-bold px-3 py-1 rounded-full font-mono uppercase tracking-widest whitespace-nowrap">
                    Most Popular
                  </span>
                )}
                <div className="text-xs text-white/45 line-clamp-2 font-body">
                  {tier.features.join(' · ')}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Etsy Strip CTA */}
      <div
        className="mt-24 rounded-2xl py-14 px-8 flex flex-col md:flex-row items-center justify-between gap-6 reveal"
        style={{
          background: 'linear-gradient(135deg, #F1641E 0%, #E8540F 100%)',
        }}
      >
        <div>
          <div className="font-mono text-xs text-white/60 uppercase tracking-widest mb-1">
            🏪 Etsy Sellers
          </div>
          <h3 className="font-display text-2xl text-white tracking-tight mb-1">
            Your shop is ready.<br />Now let's get your first sale.
          </h3>
          <p className="text-sm text-white/75">
            PMMY drives local buyers to your Etsy listings — for free. 4 months of Premium
            included for early sign-ups.
          </p>
        </div>
        <Link
          href={APP_ROUTES.SIGNUP}
          className="whitespace-nowrap bg-white text-orange-600 px-8 py-3 rounded-lg font-bold text-base transition-all duration-200 hover:bg-orange-50 hover:-translate-y-1 shadow-lg"
        >
          Connect My Etsy Shop →
        </Link>
      </div>
    </section>
  );
}
