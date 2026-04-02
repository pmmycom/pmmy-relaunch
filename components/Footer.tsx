'use client';

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer style={{ background: '#050F1E', borderTop: '1px solid rgba(255,255,255,0.07)', padding: '56px 5% 32px' }}>
      <div className="max-w-6xl mx-auto">
        {/* Top section */}
        <div className="flex flex-col md:flex-row items-start justify-between flex-wrap gap-8 mb-10 pb-10 border-b border-white/7">
          <div className="max-w-xs">
            <div className="font-display text-2xl text-white tracking-tight mb-1">
              PMMY<span className="text-teal-2">.com</span>
            </div>
            <div className="text-xs text-white/35 font-mono mb-3">
              Post Marketing Materials Your Way
            </div>
            <div className="text-xs text-white/35 leading-relaxed">
              The free local deals platform for small businesses, Etsy sellers, and deal-seeking
              shoppers. Columbia, MD.
            </div>
          </div>

          {/* Links columns */}
          <div>
            <div className="text-xs font-bold text-white/50 uppercase tracking-widest mb-3">
              Platform
            </div>
            <ul className="space-y-2">
              {['Browse Deals', 'AI Coupon Generator', 'Vendor Dashboard', 'PMMYDeals.com'].map((link) => (
                <li key={link}>
                  <a href="#" className="text-white/40 hover:text-white text-xs transition-colors duration-200">
                    {link}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <div className="text-xs font-bold text-white/50 uppercase tracking-widest mb-3">
              For Businesses
            </div>
            <ul className="space-y-2">
              {['Post a Deal', 'Etsy Sellers', 'Shopify Integration', 'Pricing'].map((link) => (
                <li key={link}>
                  <a href="#" className="text-white/40 hover:text-white text-xs transition-colors duration-200">
                    {link}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <div className="text-xs font-bold text-white/50 uppercase tracking-widest mb-3">
              Company
            </div>
            <ul className="space-y-2">
              {['About PMMY', 'Contact', 'Privacy Policy', 'Terms of Service'].map((link) => (
                <li key={link}>
                  <a href="#" className="text-white/40 hover:text-white text-xs transition-colors duration-200">
                    {link}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom section */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 flex-wrap">
          <div className="text-xs text-white/25 font-mono">
            © {currentYear} PMMY.com · All rights reserved
          </div>
          <div className="text-xs text-white/20">
            Post Marketing Materials Your Way
          </div>
        </div>
      </div>
    </footer>
  );
}
