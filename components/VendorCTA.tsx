import Link from 'next/link';
import { APP_ROUTES } from '@/lib/constants';

const PERKS = [
  'Free AI coupon generator — professional results instantly',
  'Post your first deal in under 5 minutes',
  '4 months free Premium for early sign-ups',
  'Etsy & Shopify integration — sync your listings',
  'Real-time redemption analytics dashboard',
];

const PRICING = [
  { tier: 'Free',    price: '$0',  desc: '1 deal post per month · Basic AI coupon · Standard listing placement',                                                         featured: false },
  { tier: 'Basic',   price: '$10', desc: '1 product ad · 3 AI coupons/month · Priority placement in feed',                                                              featured: false },
  { tier: 'Premium', price: '$20', desc: 'Unlimited deals · Time-of-day automation · Featured placement · Full analytics · Etsy/Shopify sync', featured: true, popular: true },
];

export function VendorCTA() {
  return (
    <section id="vendors" className="vendor-section">
      <div className="vendor-inner">
        {/* Left */}
        <div>
          <span className="section-tag" style={{ color: '#5EEAD4' }}>For Business Owners</span>
          <h2 className="section-h section-h--light reveal">Start Reaching<br />Local Customers<br />For Free</h2>
          <p className="section-sub section-sub--light reveal" style={{ marginBottom: '2rem' }}>
            No credit card. No design skills. No ad budget required. Your first deal goes live in under 5 minutes.
          </p>

          <div className="perks reveal">
            {PERKS.map((perk) => (
              <div key={perk} className="perk">
                <div className="perk-icon">✓</div>
                {perk}
              </div>
            ))}
          </div>

          <Link href={APP_ROUTES.SIGNUP} className="btn-primary reveal" style={{ marginTop: '0.5rem' }}>
            Post My First Deal Free →
          </Link>
        </div>

        {/* Right — pricing */}
        <div className="pricing-stack reveal">
          {PRICING.map((tier) => (
            <div key={tier.tier} className={`price-card${tier.featured ? ' featured' : ''}`}>
              <div className="price-tier-wrapper">
                <div className={`price-tier${tier.featured ? ' featured-tier' : ''}`}>{tier.tier}</div>
                {tier.popular && <div className="price-popular">Most Popular</div>}
              </div>
              <div>
                <span className="price-amount">{tier.price}</span>
                <span className="price-mo"> /mo</span>
              </div>
              <div className="price-desc">{tier.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
