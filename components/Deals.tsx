'use client';

const DEALS = [
  { id: 'deal-1', bannerClass: 'banner-rest',    emoji: '🍕', biz: "Mario's Pizzeria · Italian", title: 'Lunch Special — Any Slice + Drink',   discount: '30% OFF', badge: 'Today Only',    meta: '⏱ Valid 11am–3pm'      },
  { id: 'deal-2', bannerClass: 'banner-retail',  emoji: '👗', biz: 'Dahlia Boutique · Fashion',  title: 'Clearance Sale — All Summer Items',   discount: '50% OFF', badge: 'Weekend',       meta: '⏱ This weekend only'   },
  { id: 'deal-3', bannerClass: 'banner-service', emoji: '✂️', biz: 'Cuts & Style · Salon',       title: 'First-Time Visit — Haircut & Style',  discount: '$15 OFF', badge: 'New Customers', meta: '⏱ New customers only'  },
];

export function Deals() {
  const handleCopy = (e: React.MouseEvent<HTMLButtonElement>) => {
    const btn = e.currentTarget;
    const orig = btn.textContent;
    btn.textContent = '✓ Copied!';
    setTimeout(() => { btn.textContent = orig; }, 1800);
  };

  return (
    <section id="deals" className="deals-section">
      <div className="reveal">
        <span className="section-tag">Featured Today</span>
        <h2 className="section-h">Hot Deals Near You</h2>
        <p className="section-sub">Updated in real-time. New deals posted every hour by local businesses.</p>
      </div>

      <div className="deals-grid">
        {DEALS.map((deal, i) => (
          <div key={deal.id} className={`deal-card reveal reveal-delay-${i + 1}`}>
            <div className={`deal-banner ${deal.bannerClass}`}>{deal.emoji}</div>
            <div className="deal-body">
              <div className="deal-biz">{deal.biz}</div>
              <div className="deal-title">{deal.title}</div>
              <div className="deal-discount">
                {deal.discount} <span className="deal-badge">{deal.badge}</span>
              </div>
            </div>
            <div className="deal-foot">
              <span className="deal-meta">{deal.meta}</span>
              <button className="deal-btn" onClick={handleCopy}>Get Deal</button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
