'use client';

import { DEAL_CATEGORIES } from '@/lib/constants';

export function Categories() {
  return (
    <section id="categories" style={{ background: '#FFFFFF', padding: '96px 5%' }}>
      <div className="reveal max-w-6xl mx-auto">
        <span className="inline-block font-mono text-xs font-medium text-teal uppercase tracking-wider mb-2">
          Browse by Category
        </span>
        <h2 className="font-display text-4xl md:text-5xl text-navy tracking-tight leading-tight mb-2">
          What Are You<br />Shopping For?
        </h2>
        <p className="text-lg text-muted leading-relaxed max-w-xl">
          From your neighborhood restaurant to local Etsy makers — find deals that matter to you.
        </p>
      </div>

      <div className="max-w-6xl mx-auto mt-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {DEAL_CATEGORIES.map((cat, i) => (
          <div
            key={cat.type}
            className={`group reveal reveal-delay-${i + 1} bg-off border-[1.5px] border-border rounded-2xl p-7 cursor-pointer transition-all duration-300 relative overflow-hidden hover:border-teal hover:-translate-y-1`}
            style={{ ['--tw-shadow' as string]: 'none' }}
            onMouseEnter={(e) => (e.currentTarget.style.boxShadow = '0 16px 40px rgba(13,148,136,0.12)')}
            onMouseLeave={(e) => (e.currentTarget.style.boxShadow = 'none')}
          >
            <span className="block text-[2.4rem] mb-3.5">{cat.icon}</span>
            <div className="font-display text-[1.05rem] text-navy mb-1">{cat.name}</div>
            <div className="text-[0.75rem] text-teal font-semibold font-mono tracking-wide">
              {cat.count} active deals
            </div>
            <div className="absolute bottom-[18px] right-[18px] w-[30px] h-[30px] bg-off border border-border rounded-full flex items-center justify-center text-xs text-muted transition-all duration-200 group-hover:bg-teal group-hover:border-teal group-hover:text-white">
              →
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
