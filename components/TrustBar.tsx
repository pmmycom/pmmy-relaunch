'use client';

import { useEffect, useState } from 'react';
import { TRUST_STATS } from '@/lib/constants';

export function TrustBar() {
  const [counts, setCounts] = useState({ t1: 0, t2: 0, t3: 0, t4: 0 });
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const el = document.querySelector('[data-trust-bar]');
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !started) {
        setStarted(true);
        const targets = { t1: 500, t2: 2400, t3: 0, t4: 12 };
        const start = Date.now();
        const tick = () => {
          const p = Math.min((Date.now() - start) / 1600, 1);
          const e = 1 - Math.pow(1 - p, 3);
          setCounts({ t1: Math.round(e * targets.t1), t2: Math.round(e * targets.t2), t3: 0, t4: Math.round(e * targets.t4) });
          if (p < 1) requestAnimationFrame(tick);
        };
        tick();
      }
    }, { threshold: 0.5 });
    observer.observe(el);
    return () => observer.disconnect();
  }, [started]);

  return (
    <div data-trust-bar className="trust-bar">
      {TRUST_STATS.map((stat, i) => (
        <div key={stat.id} className={`trust-stat${i === TRUST_STATS.length - 1 ? ' last' : ''}`}>
          <div className="trust-num">
            {stat.prefix && <span className="trust-unit">{stat.prefix}</span>}
            <span>{stat.id === 't1' ? counts.t1 : stat.id === 't2' ? counts.t2 : stat.id === 't3' ? counts.t3 : counts.t4}</span>
            {stat.suffix && <span className="trust-unit">{stat.suffix}</span>}
          </div>
          <div className="trust-label">{stat.label}</div>
        </div>
      ))}
    </div>
  );
}
