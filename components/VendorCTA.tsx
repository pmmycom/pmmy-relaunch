import Link from 'next/link';
import { APP_ROUTES, VENDOR_PERKS, PRICING_TIERS } from '@/lib/constants';

export function VendorCTA() {
  return (
    <section id="vendors" className="relative overflow-hidden" style={{ background: '#050F1E', padding: '100px 5%' }}>
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 70% 70% at 50% 50%, rgba(13,148,136,0.08) 0%, transparent 70%)',
        }}
      />

      <div className="max-w-6xl mx-auto relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-20 items-center">
        {/* Left — vendor pitch */}
        <div>
          <span className="inline-block font-mono text-[0.68rem] font-medium text-teal-3 uppercase tracking-widest mb-2.5">
            For Business Owners
          </span>
          <h2 className="reveal font-display text-[clamp(2rem,3.5vw,2.8rem)] text-white tracking-tight leading-[1.1] mb-2.5">
            Start Reaching<br />Local Customers<br />For Free
          </h2>
          <p className="reveal text-[1.05rem] text-white/45 leading-relaxed mb-8">
            No credit card. No design skills. No ad budget required. Your first deal goes live in
            under 5 minutes.
          </p>

          {/* Perks */}
          <div className="reveal flex flex-col gap-3 mb-10">
            {VENDOR_PERKS.map((perk, i) => (
              <div key={i} className="flex items-center gap-3 text-white/70 text-[0.9rem]">
                <div
                  className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 text-teal-3 text-[0.7rem]"
                  style={{
                    background: 'rgba(13,148,136,0.2)',
                    border: '1px solid rgba(13,148,136,0.4)',
                  }}
                >
                  ✓
                </div>
                {perk}
              </div>
            ))}
          </div>

          <Link
            href={APP_ROUTES.SIGNUP}
            className="reveal inline-flex items-center gap-2 bg-teal text-white px-8 py-[0.9rem] rounded-lg font-bold text-[0.97rem] transition-all duration-200 hover:bg-teal-2 hover:-translate-y-0.5"
            style={{ boxShadow: '0 6px 28px rgba(13,148,136,0.45)' }}
          >
            Post My First Deal Free →
          </Link>
        </div>

        {/* Right — pricing stack */}
        <div className="reveal flex flex-col gap-3.5">
          {PRICING_TIERS.map((tier) => (
            <div
              key={tier.tier}
              className={`flex items-center gap-5 rounded-[14px] px-6 py-5 transition-all duration-200 ${
                tier.featured
                  ? 'border border-teal bg-teal/10'
                  : 'border border-white/10 bg-white/4 hover:border-teal/30 hover:bg-teal/5'
              }`}
              style={
                tier.featured
                  ? { boxShadow: '0 0 0 1px rgba(13,148,136,0.2), 0 8px 32px rgba(13,148,136,0.12)' }
                  : {}
              }
            >
              {/* Tier name + popular badge */}
              <div className="min-w-[80px]">
                <div
                  className={`font-display text-[0.78rem] font-semibold ${
                    tier.featured ? 'text-teal-3' : 'text-white'
                  }`}
                >
                  {tier.tier}
                </div>
                {tier.popular && (
                  <div className="mt-1 inline-block bg-teal text-navy text-[0.6rem] font-extrabold px-2 py-0.5 rounded-full font-mono uppercase tracking-widest whitespace-nowrap">
                    Most Popular
                  </div>
                )}
              </div>

              {/* Price */}
              <div className="min-w-[90px]">
                <span className="font-display text-[1.6rem] text-white tracking-tight leading-none">
                  ${tier.price}
                </span>
                <span className="text-[0.8rem] text-white/35 font-body ml-0.5">/mo</span>
              </div>

              {/* Description */}
              <div className="flex-1 text-[0.78rem] text-white/45 leading-relaxed">
                {tier.features.join(' · ')}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
