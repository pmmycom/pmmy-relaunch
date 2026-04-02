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
  const [bizName, setBizName]               = useState("Joe's Pizza");
  const [offer, setOffer]                   = useState('$5 OFF Any Slice + Drink');
  const [selectedCat, setSelectedCat]       = useState<string>('restaurant');
  const [generatedCode, setGeneratedCode]   = useState('PMMY-JP5X2R');
  const [isGenerating, setIsGenerating]     = useState(false);
  const [status, setStatus]                 = useState('Ready');
  const [btnLabel, setBtnLabel]             = useState('✨ Generate My Coupon');

  const cat = CATEGORY_GRADIENTS[selectedCat as keyof typeof CATEGORY_GRADIENTS] ?? CATEGORY_GRADIENTS.restaurant;

  const generate = async () => {
    setIsGenerating(true);
    const steps = ['Analyzing…','Writing copy…','Selecting colors…','Generating code…','Rendering…'];
    for (const s of steps) {
      setStatus(s);
      await new Promise(r => setTimeout(r, 420));
    }
    setGeneratedCode(generateCouponCode(bizName || 'My Business'));
    setStatus('✓ Generated!');
    setBtnLabel('↻ Regenerate');
    setIsGenerating(false);
    setTimeout(() => {
      setStatus('Ready');
      setBtnLabel('✨ Generate My Coupon');
    }, 4000);
  };

  return (
    <div style={{ position: 'relative', zIndex: 2 }}>
      <div
        style={{
          background: 'rgba(255,255,255,0.04)',
          border: '1px solid rgba(13,148,136,0.25)',
          borderRadius: '18px',
          padding: '22px',
          backdropFilter: 'blur(30px)',
          boxShadow: '0 30px 80px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.06)',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <span style={{ fontFamily: 'var(--font-dm-mono,monospace)', fontSize: '0.65rem', fontWeight: 500, color: '#5EEAD4', textTransform: 'uppercase', letterSpacing: '2px' }}>
            ⚡ AI Coupon Generator
          </span>
          <span style={{ fontFamily: 'var(--font-dm-mono,monospace)', fontSize: '0.62rem', color: 'rgba(255,255,255,0.3)', background: 'rgba(255,255,255,0.05)', padding: '3px 9px', borderRadius: '99px' }}>
            {status}
          </span>
        </div>

        {/* Inputs */}
        <input
          type="text"
          value={bizName}
          onChange={e => setBizName(e.target.value)}
          placeholder="Business name (e.g. Joe's Pizza)"
          style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '9px', padding: '10px 14px', color: '#fff', fontSize: '0.88rem', width: '100%', marginBottom: '10px', fontFamily: 'var(--font-epilogue,sans-serif)', outline: 'none', boxSizing: 'border-box' }}
        />
        <input
          type="text"
          value={offer}
          onChange={e => setOffer(e.target.value)}
          placeholder="Your deal (e.g. 20% OFF All Orders)"
          style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '9px', padding: '10px 14px', color: '#fff', fontSize: '0.88rem', width: '100%', marginBottom: '10px', fontFamily: 'var(--font-epilogue,sans-serif)', outline: 'none', boxSizing: 'border-box' }}
        />

        {/* Category chips */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
          {CHIPS.map(({ key, icon, label }) => (
            <button
              key={key}
              onClick={() => setSelectedCat(key)}
              style={{
                background: selectedCat === key ? 'rgba(13,148,136,0.12)' : 'rgba(255,255,255,0.05)',
                border: selectedCat === key ? '1.5px solid #14B8A6' : '1.5px solid rgba(255,255,255,0.1)',
                borderRadius: '8px',
                padding: '9px 12px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '7px',
                transition: 'all 0.15s',
              }}
            >
              <span style={{ fontSize: '1rem' }}>{icon}</span>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'rgba(255,255,255,0.7)' }}>{label}</span>
            </button>
          ))}
        </div>

        {/* Generate button */}
        <button
          onClick={generate}
          disabled={isGenerating}
          style={{
            width: '100%',
            background: '#F59E0B',
            color: '#050F1E',
            border: 'none',
            borderRadius: '10px',
            padding: '13px',
            fontFamily: 'var(--font-syne,sans-serif)',
            fontSize: '0.92rem',
            fontWeight: 700,
            cursor: isGenerating ? 'not-allowed' : 'pointer',
            opacity: isGenerating ? 0.6 : 1,
            transition: 'all 0.2s',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            letterSpacing: '0.3px',
            boxShadow: '0 4px 20px rgba(245,158,11,0.3)',
          }}
        >
          {btnLabel}
        </button>

        {/* Coupon preview */}
        <div
          style={{
            marginTop: '14px',
            borderRadius: '12px',
            overflow: 'hidden',
            border: '1.5px solid rgba(13,148,136,0.3)',
            transition: 'all 0.4s',
          }}
        >
          {/* Coupon head */}
          <div
            style={{
              padding: '14px 16px',
              background: `linear-gradient(135deg,${cat.from},${cat.to})`,
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            <div style={{ position: 'absolute', top: '-20px', right: '-20px', width: '120px', height: '120px', background: 'rgba(255,255,255,0.06)', borderRadius: '50%' }} />
            <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'rgba(255,255,255,0.7)', marginBottom: '3px' }}>
              {bizName.toUpperCase()}
            </div>
            <div style={{ fontFamily: 'var(--font-syne,sans-serif)', fontSize: '2.2rem', color: '#fff', letterSpacing: '-0.5px', lineHeight: 1 }}>
              {offer}
            </div>
            <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.65)', marginTop: '4px' }}>
              {TAGLINES[selectedCat] ?? TAGLINES.restaurant}
            </div>
          </div>

          {/* Coupon foot */}
          <div style={{ background: '#0A0F1A', padding: '10px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: '0.55rem', color: 'rgba(255,255,255,0.35)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '2px' }}>
                Coupon Code
              </div>
              <div style={{ fontFamily: 'var(--font-dm-mono,monospace)', fontSize: '0.75rem', color: '#F59E0B', letterSpacing: '2px' }}>
                {generatedCode}
              </div>
            </div>

            {/* Decorative QR */}
            <div style={{ width: '38px', height: '38px', background: 'white', borderRadius: '4px', padding: '3px', display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: '1.5px' }}>
              {QR_PAT.map((b, i) => (
                <div key={i} style={{ borderRadius: '1px', background: b ? cat.to : '#fff' }} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
