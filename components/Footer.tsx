import Image from 'next/image';

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-top">
        <div className="footer-brand">
          <Image src="/pmmy-logo.png" alt="PMMY.com" width={140} height={42} />
          <div className="footer-tagline-text">Post Marketing Materials Your Way</div>
          <div className="footer-desc">The free local deals platform for small businesses, Etsy sellers, and deal-seeking shoppers. Columbia, MD.</div>
        </div>

        <div>
          <div className="footer-col-title">Platform</div>
          <ul className="footer-links">
            {['Browse Deals', 'AI Coupon Generator', 'Vendor Dashboard', 'PMMYDeals.com'].map(l => <li key={l}><a href="#">{l}</a></li>)}
          </ul>
        </div>

        <div>
          <div className="footer-col-title">For Businesses</div>
          <ul className="footer-links">
            {['Post a Deal', 'Etsy Sellers', 'Shopify Integration', 'Pricing'].map(l => <li key={l}><a href="#">{l}</a></li>)}
          </ul>
        </div>

        <div>
          <div className="footer-col-title">Company</div>
          <ul className="footer-links">
            {['About PMMY', 'Contact', 'Privacy Policy', 'Terms of Service'].map(l => <li key={l}><a href="#">{l}</a></li>)}
          </ul>
        </div>
      </div>

      <div className="footer-bottom">
        <div className="footer-copy">© {new Date().getFullYear()} PMMY.com · All rights reserved</div>
        <div className="footer-made">Post Marketing Materials Your Way</div>
      </div>
    </footer>
  );
}
