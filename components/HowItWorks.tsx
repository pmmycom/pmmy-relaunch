const STEPS = [
  {
    num: '01',
    title: 'Sign Up Free in 2 Minutes',
    desc: 'Enter your business name, category, and your best deal. No design skills or credit card required. Ever.',
  },
  {
    num: '02',
    title: 'AI Generates Your Coupon',
    desc: 'Our AI writes your headline, tagline, and coupon code in under 60 seconds — then publishes it live to the PMMY deals feed.',
  },
  {
    num: '03',
    title: 'Customers Find & Redeem',
    desc: 'Nearby buyers find your deal, scan the QR code, and walk in — or click through to your Etsy shop. You track every redemption free.',
  },
];

export function HowItWorks() {
  return (
    <section id="how" className="hiw-section">
      <div className="hiw-inner">
        <div className="reveal">
          <span className="section-tag" style={{ color: '#5EEAD4' }}>How It Works</span>
          <h2 className="section-h section-h--light">Simple for<br />Everyone</h2>
          <p className="section-sub section-sub--light">Whether you&apos;re a shopper or a business owner, PMMY makes it effortless.</p>
        </div>

        <div className="steps-grid">
          <div className="steps-connector" />
          {STEPS.map((step, i) => (
            <div key={step.num} className={`step-card reveal reveal-delay-${i + 1}`}>
              <div className="step-num">{step.num}</div>
              <div className="step-title">{step.title}</div>
              <div className="step-desc">{step.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
