const CATEGORIES = [
  { icon: '🍽️', name: 'Restaurants',       count: '284 active deals', type: 'restaurant' },
  { icon: '🛍️', name: 'Retail & Clothing', count: '156 active deals', type: 'retail'     },
  { icon: '🔧', name: 'Services',           count: '98 active deals',  type: 'service'    },
  { icon: '🥦', name: 'Groceries & Produce',count: '72 active deals',  type: 'grocery'    },
];

export function Categories() {
  return (
    <section id="categories" className="categories-section">
      <div className="reveal">
        <span className="section-tag">Browse by Category</span>
        <h2 className="section-h">What Are You<br />Shopping For?</h2>
        <p className="section-sub">From your neighborhood restaurant to local Etsy makers — find deals that matter to you.</p>
      </div>

      <div className="cat-grid">
        {CATEGORIES.map((cat, i) => (
          <div key={cat.type} className={`cat-card reveal reveal-delay-${i + 1}`}>
            <span className="cat-icon">{cat.icon}</span>
            <div className="cat-name">{cat.name}</div>
            <div className="cat-count">{cat.count}</div>
            <div className="cat-arrow">→</div>
          </div>
        ))}
      </div>
    </section>
  );
}
