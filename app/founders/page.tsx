export const dynamic = 'force-dynamic';

import { Fraunces, JetBrains_Mono, Inter } from 'next/font/google';
import { createClient } from '@supabase/supabase-js';
import FoundersApplyForm from './FoundersApplyForm';
import './founders.css';

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  style: ['normal', 'italic'],
  variable: '--fv-serif',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--fv-mono',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--fv-sans',
  display: 'swap',
});

const TOTAL_SLOTS = 25;

async function getSlotsData() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  type SlotShop = { slot: number; shop_name: string };
  const empty = { claimed: 0, open: TOTAL_SLOTS, shops: [] as SlotShop[] };

  if (!url || !key) {
    console.error('[founders/getSlotsData] Missing Supabase env vars');
    return empty;
  }

  const supabase = createClient(url, key);

  const { data, error } = await supabase
    .from('founding_vendor_applications')
    .select('shop_name, created_at, status')
    .order('created_at', { ascending: true });

  if (error) {
    console.error('[founders/getSlotsData] DB error:', error);
    return empty;
  }

  const allRows = (data ?? []) as { shop_name: string; created_at: string; status: string }[];
  // Log char codes of status values to reveal hidden characters
  allRows.forEach(r => {
    const codes = [...r.status].map(c => c.charCodeAt(0));
    console.log(`[founders/getSlotsData] "${r.shop_name}" status bytes:`, codes, '→', JSON.stringify(r.status));
  });

  const shops = allRows.filter(r => r.status.trim() === 'approved');
  console.log('[founders/getSlotsData] approved shops:', shops.length);
  return {
    claimed: shops.length,
    open: Math.max(0, TOTAL_SLOTS - shops.length),
    shops: shops.map((r, i) => ({ slot: i + 1, shop_name: r.shop_name })),
  };
}

export default async function FoundersPage() {
  const slots = await getSlotsData();

  return (
      <div className={`fv-root ${fraunces.variable} ${jetbrainsMono.variable} ${inter.variable}`}>

        {/* NAV */}
        <nav className="fv-nav">
          <div className="fv-container row">
            <a href="/" className="fv-brand">PMMY<sup>BETA</sup></a>
            <div className="fv-slots-badge">
              <strong>{slots.open}</strong> of {TOTAL_SLOTS} founding slots open
            </div>
          </div>
        </nav>

        {/* HERO */}
        <header className="fv-hero">
          <div className="fv-container fv-hero-grid">
            <div>
              <div className="eyebrow">Founding Vendor Program / Closes Jul 24, 2026</div>
              <h1>We don&apos;t need 500,000 vendors. <em>We need 25.</em></h1>
              <p className="lede">
                PMMY is a deals platform built for indie Shopify shops. We&apos;re selecting our founding twenty-five — the shops we&apos;ll work alongside as we build the rest of this. If that&apos;s you, we&apos;d love to talk.
              </p>
              <div className="fv-hero-actions">
                <a href="#apply" className="fv-btn fv-btn-primary">Apply for a slot →</a>
                <a href="#how" className="fv-btn fv-btn-secondary">How it works</a>
              </div>
            </div>

            <aside className="fv-hero-side">
              <div className="stamp">
                &ldquo;Etsy banned us. Meta ads were eating our margins. We needed something different — so we&apos;re building it. We want 25 shops to build it with us.&rdquo;
              </div>
              <div className="fv-counter-big">
                {slots.claimed}<span className="denom">/{TOTAL_SLOTS}</span>
              </div>
              <div className="fv-counter-label">Founding slots claimed so far</div>
            </aside>
          </div>
        </header>

        <hr className="fv-rule" />

        {/* THE OFFER */}
        <section className="fv-section fv-section-tint">
          <div className="fv-container">
            <div className="eyebrow">What founding vendors get</div>
            <h2 style={{ fontSize: 'clamp(1.9rem, 3.5vw, 2.6rem)', maxWidth: '22ch', marginTop: '0.8rem' }}>
              A real seat at the table. Not a starter pack.
            </h2>
            <div className="fv-offer-grid">
              {[
                { label: 'For life',      title: 'Free access to every paid feature',        body: "Whatever we launch — featured placement tiers, advanced analytics, marketing tools — you get it free. Forever. Not a 90-day trial." },
                { label: 'First 90 days', title: 'Featured placement on the deals feed',     body: "Your deals surface ahead of standard vendors during PMMY's launch window. Top-of-feed visibility when consumer traffic is highest." },
                { label: 'Forever',       title: 'Founding Vendor badge',                    body: "A trust signal on your listings and on your shop. We made it small and intentional — not a banner." },
                { label: 'Direct line',   title: 'Input on the product roadmap',             body: "Monthly call with the founders. You tell us what indie shops actually need, we build it. This is the part we mean most." },
                { label: 'At launch',     title: 'Your name in the launch announcement',     body: "Press release, Product Hunt, founder post — your shop named as part of the founding cohort. Real visibility on launch day." },
                { label: 'If we make it', title: 'Equity-style consideration',               body: "If PMMY raises or exits, founding vendors aren't forgotten. We're putting this in writing in your agreement. We'll talk specifics on the call." },
              ].map(card => (
                <div key={card.label} className="fv-offer-card">
                  <div className="label">{card.label}</div>
                  <h3>{card.title}</h3>
                  <p>{card.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* THE WALL */}
        <section className="fv-section">
          <div className="fv-container">
            <div className="eyebrow">The founding wall</div>
            <h2 style={{ fontSize: 'clamp(1.9rem, 3.5vw, 2.6rem)', maxWidth: '22ch', marginTop: '0.8rem' }}>
              Twenty-five slots. Filling in real time.
            </h2>
            <p style={{ maxWidth: '60ch', marginTop: '1rem', color: 'var(--muted)' }}>
              When you join, your shop&apos;s name goes up on the wall — visible to every visitor to this page. Open slots are first-come, first-served. We close applications when we hit 25, or on July 24, whichever happens first.
            </p>

            <div className="fv-wall" aria-label="Founding vendor wall, 25 slots">
              {Array.from({ length: TOTAL_SLOTS }, (_, i) => {
                const slotNum = i + 1;
                const shop = slots.shops.find(s => s.slot === slotNum);
                const isClaimed = !!shop;
                return (
                  <div key={slotNum} className={`fv-slot ${isClaimed ? 'claimed' : 'open'}`}>
                    <span className="num">{String(slotNum).padStart(2, '0')}</span>
                    <span className="name">
                      {isClaimed ? shop.shop_name : 'open'}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="fv-wall-meta">
              <span>Claimed: {slots.claimed} / {TOTAL_SLOTS}</span>
              <span>Open: <strong>{slots.open} slots</strong></span>
              <span>Closes Jul 24, 2026</span>
            </div>
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section id="how" className="fv-section fv-section-tint">
          <div className="fv-container">
            <div className="eyebrow">How it works</div>
            <h2 style={{ fontSize: 'clamp(1.9rem, 3.5vw, 2.6rem)', maxWidth: '24ch', marginTop: '0.8rem' }}>
              One click to connect. We do the rest.
            </h2>
            <div className="fv-steps">
              {[
                { n: 'I.',   title: 'Connect your Shopify store',       body: 'Click "Connect Shopify" and authorize PMMY. We pull your listings and any active discount codes automatically. Setup takes about five minutes.' },
                { n: 'II.',  title: 'We surface your deals',            body: 'Your products and promo codes appear on the PMMY consumer deals feed. Shoppers find you through category browsing, search, and our weekly newsletter.' },
                { n: 'III.', title: 'Buyers click through to your shop', body: "Every click goes directly to your store. You own the checkout, the customer data, the relationship. We don't touch any of it." },
              ].map(step => (
                <div key={step.n} className="fv-step">
                  <div className="step-num">{step.n}</div>
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* WHY PMMY */}
        <section className="fv-section">
          <div className="fv-container">
            <div className="fv-why-grid">
              <div>
                <div className="eyebrow">Why this exists</div>
                <h2 className="fv-why" style={{ marginTop: '0.8rem', fontSize: 'clamp(1.8rem, 3.5vw, 2.6rem)' }}>
                  The platforms got hostile. We&apos;re building one that isn&apos;t.
                </h2>
              </div>
              <div className="fv-points">
                <p><strong>Etsy raised fees again.</strong> Plus algorithm changes that buried small shops without warning. We&apos;re done renting our customer relationships from a marketplace that doesn&apos;t see us.</p>
                <p><strong>Meta ads got priced out for indie shops.</strong> CPCs for &ldquo;small business owner&rdquo; audiences hit $4. Margins on a $35 candle can&apos;t survive a $20 customer acquisition cost.</p>
                <p><strong>Customers want indie. They just can&apos;t find it.</strong> The big platforms surface what pays for placement. PMMY surfaces what&apos;s actually interesting. Different rules, same internet.</p>
              </div>
            </div>
          </div>
        </section>

        {/* FOUNDER NOTE */}
        <section className="fv-founder">
          <div className="fv-container">
            <div className="eyebrow">A note from the founders</div>
            <h2>We&apos;ve spent the last six months building this. Now we want twenty-five shops to build the rest of it with us.</h2>
            <p>We&apos;re a small two-person team — a daughter and her dad. Janice runs operations and product, John handles partnerships and the long view. We&apos;re not a venture-backed startup with a 30-person growth team. We&apos;re betting our own time and money on this because we think indie Shopify makers deserve a better deal than what&apos;s currently on offer.</p>
            <p>If you&apos;re an indie shop owner — solo, two-person, hand-making your products, fighting the platform algorithm tax — we want you in the founding cohort. Reach out. Tell us what you make and what&apos;s broken in your current setup. We read every reply.</p>
            <div className="sig">— Janice &amp; John<small>Founders, PMMY</small></div>
          </div>
        </section>

        {/* FAQ */}
        <section className="fv-section">
          <div className="fv-container">
            <div className="eyebrow">Frequently asked</div>
            <h2 style={{ fontSize: 'clamp(1.9rem, 3.5vw, 2.6rem)', marginTop: '0.8rem' }}>Questions, mostly real ones.</h2>
            <div className="fv-faq">
              {[
                { q: "Is this actually free, or are you going to start charging at some point?",
                  a: "Founding vendors are free for life. Paid tiers will exist post-launch (featured placement, advanced analytics, possibly premium ad tools) — and founding vendors get those free too. We're putting it in writing in your agreement. The 25 founding slots is the only thing that doesn't repeat." },
                { q: "What does PMMY get out of this if we're not paying?",
                  a: "Three things. One: a strong deals feed at launch so we look real to subsequent vendors. Two: testimonials, feedback, and product input from people who actually run shops. Three: word of mouth — founding vendors who love the platform tell other indie shop owners. Honest answer." },
                { q: "Do I lose customer data or control over my store?",
                  a: "No. We pull listings and discount codes via the standard Shopify API. Every sale goes through your store. You own the customer, the checkout, the data, the relationship. PMMY surfaces your deals — your shop handles the rest." },
                { q: "What if PMMY shuts down?",
                  a: "Realistic question. If we shut down, you disconnect Shopify and lose nothing — your store, your customers, your data are yours. The risk on your side is the time it took to apply, which is about ten minutes. We're trying to earn your trust, not lock you in." },
                { q: "How is this different from Honey, RetailMeNot, Slickdeals, etc?",
                  a: "Those platforms are built around the biggest brands paying for placement. They surface Walmart, Amazon, and Nike deals because that's where the money is. PMMY is built specifically for indie shops, which means our entire feed curation, search, and consumer audience is geared toward people who want indie — not bargain hunters chasing big-brand markdowns." },
                { q: "I'm not a Shopify store yet. Can I still join?",
                  a: "Not in the founding cohort, no. The 25 slots require Shopify integration, which is what we've built the platform around. If you're planning to move to Shopify in the next 60 days, reach out anyway — we'll keep you on a waitlist for the next cohort." },
              ].map(item => (
                <details key={item.q} className="fv-qa">
                  <summary>{item.q}</summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* APPLY */}
        <section id="apply" className="fv-section fv-section-tint">
          <div className="fv-container">
            <FoundersApplyForm />
          </div>
        </section>

        {/* FOOTER */}
        <footer className="fv-footer">
          <div className="fv-container">
            <div className="row" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
              <div>PMMY · Founding Vendor Program</div>
              <div>hello@pmmy.com</div>
              <div>Closes Jul 24, 2026</div>
            </div>
          </div>
        </footer>
      </div>
  );
}
