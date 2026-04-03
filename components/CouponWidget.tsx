'use client';

import { useState } from 'react';
import { CATEGORY_GRADIENTS } from '@/lib/constants';
import { generateCouponCode } from '@/lib/auth';

const CHIPS = [
  { key: 'restaurant', icon: '🍽️', label: 'Restaurant' },
  { key: 'retail',     icon: '🛍️', label: 'Retail' },
  { key: 'service',    icon: '🔧', label: 'Service' },
  { key: 'grocery',    icon: '🥦', label: 'Grocery' },
] as const;

const TAGLINES: Record<string, string> = {
  restaurant: 'Dine-in or takeout · Limited time offer',
  retail:     'In-store or online · While supplies last',
  service:    'New & returning customers welcome',
  grocery:    'Fresh savings · Available today only',
};

const QR_PAT = [1,0,1,1,0,0,1,0,1,0,1,1,0,1,0,1,1,0,0,1,0,1,0,0,1];

export function CouponWidget() {
  const [bizName, setBizName]             = useState("Joe's Pizza");
  const [offer, setOffer]                 = useState('$5 OFF Any Slice + Drink');
  const [selectedCat, setSelectedCat]     = useState<string>('restaurant');
  const [generatedCode, setGeneratedCode] = useState('PMMY-JP5X2R');
  const [isGenerating, setIsGenerating]   = useState(false);
  const [status, setStatus]               = useState('Ready');
  const [btnLabel, setBtnLabel]           = useState('✨ Generate My Coupon');

  const cat = CATEGORY_GRADIENTS[selectedCat as keyof typeof CATEGORY_GRADIENTS] ?? CATEGORY_GRADIENTS.restaurant;

  const generate = async () => {
    setIsGenerating(true);
    for (const s of ['Analyzing…', 'Writing copy…', 'Selecting colors…', 'Generating code…', 'Rendering…']) {
      setStatus(s);
      await new Promise(r => setTimeout(r, 420));
    }
    setGeneratedCode(generateCouponCode(bizName || 'My Business'));
    setStatus('✓ Generated!');
    setBtnLabel('↻ Regenerate');
    setIsGenerating(false);
    setTimeout(() => { setStatus('Ready'); setBtnLabel('✨ Generate My Coupon'); }, 4000);
  };

  return (
    <div className="widget-card">
      {/* Header */}
      <div className="widget-header">
        <span className="widget-title">⚡ AI Coupon Generator</span>
        <span className="widget-status">{status}</span>
      </div>

      {/* Inputs */}
      <input className="widget-input" type="text" value={bizName} onChange={e => setBizName(e.target.value)} placeholder="Business name (e.g. Joe's Pizza)" />
      <input className="widget-input" type="text" value={offer}   onChange={e => setOffer(e.target.value)}   placeholder="Your deal (e.g. 20% OFF All Orders)" />

      {/* Category chips */}
      <div className="widget-chips">
        {CHIPS.map(({ key, icon, label }) => (
          <button
            key={key}
            className={`cat-chip${selectedCat === key ? ' active' : ''}`}
            onClick={() => setSelectedCat(key)}
          >
            <span className="cat-chip-icon">{icon}</span>
            <span className="cat-chip-label">{label}</span>
          </button>
        ))}
      </div>

      {/* Generate button */}
      <button className="gen-btn" onClick={generate} disabled={isGenerating}>
        {btnLabel}
      </button>

      {/* Coupon preview */}
      <div className="coupon-out">
        {/* Head — background is dynamic (depends on selected category) */}
        <div
          className="coupon-head"
          style={{ background: `linear-gradient(135deg,${cat.from},${cat.to})` }}
        >
          <div className="coupon-head-circle" />
          <div className="coupon-biz">{bizName.toUpperCase()}</div>
          <div className="coupon-deal">{offer}</div>
          <div className="coupon-tagline">{TAGLINES[selectedCat] ?? TAGLINES.restaurant}</div>
        </div>

        {/* Foot */}
        <div className="coupon-foot">
          <div>
            <div className="coupon-code-label">Coupon Code</div>
            <div className="coupon-code">{generatedCode}</div>
          </div>
          <div className="coupon-qr">
            {QR_PAT.map((b, i) => (
              <div key={i} className="qr-px" style={{ background: b ? cat.to : '#fff' }} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
