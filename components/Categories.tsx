'use client';

import { DEAL_CATEGORIES } from '@/lib/constants';

export function Categories() {
  return (
    <section className="py-24 px-[5%] bg-white" id="categories">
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
            className={`reveal reveal-delay-${i + 1} bg-off border-2 border-border rounded-2xl p-7 cursor-pointer transition-all duration-300 relative overflow-hidden hover:border-teal hover:shadow-lg hover:-translate-y-1`}
          >
            <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-teal/0 to-teal/6 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
            <span className="block text-3xl mb-3">{cat.icon}</span>
            <div className="font-display text-lg text-navy mb-1">{cat.name}</div>
            <div className="text-xs text-teal font-semibold font-mono tracking-wide">
              {cat.count} active deals
            </div>
            <div className="absolute bottom-4 right-4 w-7 h-7 bg-off border border-border rounded-full flex items-center justify-center text-xs text-muted transition-all duration-200 group-hover:bg-teal group-hover:border-teal group-hover:text-white">
              →
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
