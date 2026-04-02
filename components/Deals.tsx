'use client';

import { FEATURED_DEALS, CATEGORY_GRADIENTS } from '@/lib/constants';

export function Deals() {
  const handleCopyDeal = (e: React.MouseEvent<HTMLButtonElement>) => {
    const btn = e.currentTarget;
    const original = btn.textContent;
    btn.textContent = '✓ Copied!';
    setTimeout(() => {
      btn.textContent = original;
    }, 1800);
  };

  return (
    <section id="deals" style={{ background: '#F0F4F8', padding: '96px 5%' }}>
      <div className="max-w-6xl mx-auto">
        <div className="reveal">
          <span className="inline-block font-mono text-xs font-medium text-teal uppercase tracking-wider mb-2">
            Featured Today
          </span>
          <h2 className="font-display text-4xl md:text-5xl text-navy tracking-tight leading-tight mb-2">
            Hot Deals Near You
          </h2>
          <p className="text-lg text-muted leading-relaxed max-w-2xl">
            Updated in real-time. New deals posted every hour by local businesses.
          </p>
        </div>

        <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-6">
          {FEATURED_DEALS.map((deal, i) => (
            <div
              key={deal.id}
              className={`reveal reveal-delay-${i + 1} bg-white border-2 border-border rounded-2xl overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl hover:border-teal`}
            >
              {/* Deal Banner */}
              <div
                className="h-[90px] flex items-center justify-center text-[2.6rem] relative overflow-hidden"
                style={{
                  background: `linear-gradient(135deg, ${CATEGORY_GRADIENTS[deal.type as keyof typeof CATEGORY_GRADIENTS]?.from ?? '#555'}, ${CATEGORY_GRADIENTS[deal.type as keyof typeof CATEGORY_GRADIENTS]?.to ?? '#888'})`,
                }}
              >
                <div className="absolute inset-0 opacity-15" style={{ background: 'inherit' }} />
                {CATEGORY_GRADIENTS[deal.type as keyof typeof CATEGORY_GRADIENTS]?.emoji}
              </div>

              {/* Deal Body */}
              <div className="p-4">
                <div className="text-xs text-teal font-semibold font-mono uppercase tracking-tight mb-1">
                  {deal.business} · {deal.category}
                </div>
                <h3 className="font-display text-base text-navy mb-2 leading-tight">
                  {deal.title}
                </h3>
                <div className="flex items-center gap-2">
                  <span className="font-display text-2xl text-navy tracking-tight">
                    {deal.discount}
                  </span>
                  <span
                    className="inline-block bg-teal/8 text-teal border border-teal/20 rounded-full text-xs font-bold px-2 py-0.5 font-mono tracking-widest uppercase"
                  >
                    {deal.badge}
                  </span>
                </div>
              </div>

              {/* Deal Footer */}
              <div
                className="px-4 py-3 border-t border-border flex items-center justify-between"
              >
                <span className="text-xs text-muted">{deal.time}</span>
                <button
                  onClick={handleCopyDeal}
                  className="bg-navy text-white border-none rounded px-4 py-1.5 text-xs font-bold cursor-pointer transition-all duration-200 hover:bg-teal font-body"
                >
                  Get Deal
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
