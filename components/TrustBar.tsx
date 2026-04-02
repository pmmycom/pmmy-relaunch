'use client';

import { useEffect, useState } from 'react';
import { TRUST_STATS } from '@/lib/constants';

export function TrustBar() {
  const [counts, setCounts] = useState({
    t1: 0,
    t2: 0,
    t3: 0,
    t4: 0,
  });
  const [hasStarted, setHasStarted] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !hasStarted) {
          setHasStarted(true);
          animateCounters();
        }
      },
      { threshold: 0.5 }
    );

    const element = document.querySelector('[data-trust-bar]');
    if (element) {
      observer.observe(element);
    }

    return () => observer.disconnect();
  }, [hasStarted]);

  const animateCounters = () => {
    const targets = { t1: 500, t2: 2400, t3: 0, t4: 12 };
    const duration = 1600;
    const start = Date.now();

    const tick = () => {
      const progress = Math.min((Date.now() - start) / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);

      setCounts({
        t1: Math.round(ease * targets.t1),
        t2: Math.round(ease * targets.t2),
        t3: Math.round(ease * targets.t3),
        t4: Math.round(ease * targets.t4),
      });

      if (progress < 1) {
        requestAnimationFrame(tick);
      }
    };

    tick();
  };

  return (
    <div
      data-trust-bar
      className="flex items-center justify-center flex-wrap"
      style={{
        background: '#0A1F38',
        borderTop: '1px solid rgba(13,148,136,0.15)',
        borderBottom: '1px solid rgba(13,148,136,0.15)',
        padding: '22px 5%',
      }}
    >
      {TRUST_STATS.map((stat) => (
        <div
          key={stat.id}
          className="flex-1 min-w-[140px] text-center py-3 px-5 relative"
          style={{
            borderRight: stat !== TRUST_STATS[TRUST_STATS.length - 1]
              ? '1px solid rgba(255,255,255,0.08)'
              : 'none',
          }}
        >
          <div className="font-display text-[2rem] text-white tracking-[-1px] leading-none">
            {stat.prefix && <span className="text-teal-2">{stat.prefix}</span>}
            <span>{stat.id === 't1' ? counts.t1 : stat.id === 't2' ? counts.t2 : stat.id === 't3' ? counts.t3 : counts.t4}</span>
            {stat.suffix && <span className="text-teal-2">{stat.suffix}</span>}
          </div>
          <div className="text-xs text-white/35 mt-1 font-mono tracking-tight">
            {stat.label}
          </div>
        </div>
      ))}
    </div>
  );
}
