'use client';

import { HOW_IT_WORKS } from '@/lib/constants';

export function HowItWorks() {
  return (
    <section id="how" className="relative overflow-hidden" style={{ background: '#050F1E', padding: '96px 5%' }}>
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 60% 80% at 0% 50%, rgba(13, 148, 136, 0.1) 0%, transparent 60%), ' +
            'radial-gradient(ellipse 60% 80% at 100% 50%, rgba(245, 158, 11, 0.05) 0%, transparent 60%)',
        }}
      />

      <div className="max-w-6xl mx-auto relative z-10">
        <div className="reveal">
          <span className="inline-block font-mono text-xs font-medium text-teal-3 uppercase tracking-wider mb-2">
            How It Works
          </span>
          <h2 className="font-display text-4xl md:text-5xl text-white tracking-tight leading-tight mb-2">
            Simple for<br />Everyone
          </h2>
          <p className="text-lg text-white/45 leading-relaxed max-w-2xl">
            Whether you're a shopper or a business owner, PMMY makes it effortless.
          </p>
        </div>

        <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-6 relative">
          {/* Connection line (desktop only) */}
          <div
            className="hidden md:block absolute top-9 left-1/3 right-1/3 h-px"
            style={{
              background: 'linear-gradient(90deg, var(--teal), var(--teal))',
              borderTop: '1px dashed rgba(13, 148, 136, 0.4)',
            }}
          />

          {HOW_IT_WORKS.map((step, i) => (
            <div
              key={step.num}
              className={`reveal reveal-delay-${i + 1} bg-white/3 border border-white/7 rounded-2xl p-7 relative z-10 transition-all duration-300 hover:border-teal/35 hover:bg-teal/6 hover:-translate-y-1`}
            >
              <div
                className="w-10 h-10 rounded-2xl mb-3 flex items-center justify-center font-display text-xs tracking-wider text-teal-3"
                style={{
                  background: 'rgba(13, 148, 136, 0.12)',
                  border: '1px solid rgba(13, 148, 136, 0.25)',
                }}
              >
                {step.num}
              </div>
              <div className="font-display text-lg text-white mb-2">{step.title}</div>
              <div className="text-sm text-white/45 leading-relaxed">{step.desc}</div>

              {/* Step connector (mobile) */}
              {i < HOW_IT_WORKS.length - 1 && (
                <div className="md:hidden absolute bottom--6 right-1/2 translate-x-1/2 text-teal text-xs opacity-50">
                  ↓
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
