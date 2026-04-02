'use client';

import { useState } from 'react';
import { CATEGORY_GRADIENTS, CATEGORY_GRADIENTS as CATEGORIES_STYLES } from '@/lib/constants';
import { generateCouponCode } from '@/lib/auth';

export function CouponWidget() {
  const [bizName, setBizName] = useState("Joe's Pizza");
  const [offer, setOffer] = useState('$5 OFF Any Slice + Drink');
  const [selectedCategory, setSelectedCategory] = useState<string>('restaurant');
  const [generatedCode, setGeneratedCode] = useState('PMMY-JP5X2R');
  const [isGenerating, setIsGenerating] = useState(false);
  const [status, setStatus] = useState('Ready');

  const activeCategory =
    CATEGORY_GRADIENTS[selectedCategory as keyof typeof CATEGORY_GRADIENTS] || CATEGORY_GRADIENTS.restaurant;

  const taglines: Record<string, string> = {
    restaurant: 'Dine-in or takeout · Limited time offer',
    retail: 'In-store or online · While supplies last',
    service: 'New & returning customers welcome',
    grocery: 'Fresh savings · Available today only',
  };

  const generateCoupon = async () => {
    setIsGenerating(true);
    const steps = ['Analyzing…', 'Writing copy…', 'Selecting colors…', 'Generating code…', 'Rendering…'];

    for (const step of steps) {
      setStatus(step);
      await new Promise((r) => setTimeout(r, 420));
    }

    // Generate new code
    const newCode = generateCouponCode(bizName || 'My Business');
    setGeneratedCode(newCode);

    setStatus('✓ Generated!');
    setIsGenerating(false);

    setTimeout(() => {
      setStatus('Ready');
    }, 4000);
  };

  const generateQrBlocks = () => {
    const pat = [
      1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 1,
    ];
    return pat;
  };

  const dark = activeCategory.to;
  const light = activeCategory.from === '#C0392B' ? '#fff' : activeCategory.to;

  return (
    <div className="hero-widget relative z-10 animate-fade-slide-up animation-delay-200">
      <div
        className="widget-card rounded-3xl p-6 backdrop-blur-3xl border border-teal/25"
        style={{
          background: 'rgba(255, 255, 255, 0.04)',
          boxShadow:
            '0 30px 80px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
        }}
      >
        {/* Widget Header */}
        <div className="flex items-center justify-between mb-4">
          <span className="font-mono text-xs font-medium text-teal-3 uppercase tracking-widest">
            ⚡ AI Coupon Generator
          </span>
          <span
            className="font-mono text-xs text-white/30 bg-white/5 px-2.5 py-1 rounded-full"
          >
            {status}
          </span>
        </div>

        {/* Inputs */}
        <input
          type="text"
          value={bizName}
          onChange={(e) => setBizName(e.target.value)}
          placeholder="Business name (e.g. Joe's Pizza)"
          className="w-full bg-white/6 border border-white/12 rounded-xl px-3.5 py-2.5 text-white text-sm font-body mb-2.5 focus:border-teal/50 focus:bg-white/8 transition-all placeholder:text-white/25 outline-none"
        />
        <input
          type="text"
          value={offer}
          onChange={(e) => setOffer(e.target.value)}
          placeholder="Your deal (e.g. 20% OFF All Orders)"
          className="w-full bg-white/6 border border-white/12 rounded-xl px-3.5 py-2.5 text-white text-sm font-body mb-2.5 focus:border-teal/50 focus:bg-white/8 transition-all placeholder:text-white/25 outline-none"
        />

        {/* Category Chips */}
        <div className="grid grid-cols-2 gap-2.5 mb-2.5">
          {([
            { key: 'restaurant', icon: '🍽️', label: 'Restaurant' },
            { key: 'retail',     icon: '🛍️', label: 'Retail' },
            { key: 'service',    icon: '🔧', label: 'Service' },
            { key: 'grocery',    icon: '🥦', label: 'Grocery' },
          ] as const).map(({ key, icon, label }) => (
            <button
              key={key}
              onClick={() => setSelectedCategory(key)}
              className={`flex items-center gap-[7px] px-3 py-[9px] rounded-lg border-[1.5px] cursor-pointer transition-all duration-150 ${
                selectedCategory === key
                  ? 'border-teal-2 bg-teal/12'
                  : 'border-white/10 bg-white/5'
              }`}
            >
              <span className="text-base">{icon}</span>
              <span className="text-[0.75rem] font-bold text-white/70">{label}</span>
            </button>
          ))}
        </div>

        {/* Generate Button */}
        <button
          onClick={generateCoupon}
          disabled={isGenerating}
          className="w-full bg-amber text-navy py-3 rounded-xl font-display font-bold text-sm cursor-pointer transition-all duration-200 hover:bg-amber-2 hover:-translate-y-0.5 disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-amber-glow hover:shadow-amber-glow-lg"
          style={{
            boxShadow: '0 4px 20px rgba(245, 158, 11, 0.3)',
          }}
        >
          <span>✨</span> {isGenerating ? 'Generating...' : 'Generate My Coupon'}
        </button>

        {/* Coupon Preview */}
        <div
          className="mt-3.5 rounded-2xl overflow-hidden border-[1.5px] border-teal/30 transition-all duration-400"
          style={{ opacity: 1 }}
        >
          <div
            className="px-4 py-3.5 relative overflow-hidden"
            style={{
              background: `linear-gradient(135deg, ${activeCategory.from}, ${activeCategory.to})`,
            }}
          >
            <div
              className="absolute top--5 right--5 w-30 h-30 bg-white/6 rounded-full"
              style={{}}
            />
            <div className="text-xs font-bold text-white/70 mb-1">
              {bizName.toUpperCase()}
            </div>
            <div className="font-display text-4xl text-white tracking-tight leading-none font-bold">
              {offer}
            </div>
            <div className="text-xs text-white/65 mt-1">
              {taglines[selectedCategory] || taglines.restaurant}
            </div>
          </div>

          {/* Coupon Footer */}
          <div className="bg-navy-2 px-4 py-2.5 flex items-center justify-between">
            <div>
              <div className="text-xs text-white/35 uppercase tracking-wider font-mono mb-0.5">
                Coupon Code
              </div>
              <div className="font-mono text-xs text-amber tracking-widest font-semibold">
                {generatedCode}
              </div>
            </div>

            {/* QR Code Placeholder */}
            <div className="w-10 h-10 bg-white rounded-md p-0.5 grid grid-cols-5 gap-0.5">
              {generateQrBlocks().map((block, i) => (
                <div
                  key={i}
                  className="rounded"
                  style={{
                    background: block
                      ? activeCategory.from
                      : '#fff',
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
