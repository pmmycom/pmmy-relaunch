'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import QRCode from 'react-qr-code';
import { Navigation } from '@/components/Navigation';
import { Footer } from '@/components/Footer';
import { VisitTracker } from '@/components/VisitTracker';

// ─── Types ────────────────────────────────────────────────────────
interface VendorInfo {
  business_name: string;
  location_lat: number | null;
  location_lng: number | null;
  zip_code: string | null;
  website?: string | null;
  etsy_shop_id?: string | null;
}

interface BrowseDeal {
  id: string;
  title: string;
  description: string | null;
  discount_type: 'percent' | 'fixed' | 'bogo' | 'free_item';
  discount_value: number;
  coupon_code: string;
  category: string | null;
  time_start_hour: number | null;
  time_end_hour: number | null;
  expires_at: string | null;
  views: number;
  redemptions: number;
  coupon_style: string | null;
  destination_url: string | null;
  created_at: string;
  vendors: VendorInfo | null;
  _distanceMi?: number | null;
}

interface UserLocation { lat: number; lng: number }

// ─── Constants ────────────────────────────────────────────────────
const CATEGORIES = [
  { key: 'all',        label: 'All',        emoji: '✨' },
  { key: 'restaurant', label: 'Restaurant', emoji: '🍽️' },
  { key: 'retail',     label: 'Retail',     emoji: '🛍️' },
  { key: 'service',    label: 'Service',    emoji: '🔧' },
  { key: 'grocery',    label: 'Grocery',    emoji: '🥦' },
];

const RADII = [5, 10, 25, 50];

const BANNER_GRADIENT: Record<string, string> = {
  restaurant: 'linear-gradient(135deg,#C0392B,#E74C3C)',
  retail:     'linear-gradient(135deg,#4C1D95,#7C3AED)',
  service:    'linear-gradient(135deg,#0F766E,#14B8A6)',
  grocery:    'linear-gradient(135deg,#15803D,#22C55E)',
};
const CAT_EMOJI: Record<string, string> = {
  restaurant:'🍽️', retail:'🛍️', service:'🔧', grocery:'🥦',
};

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://pmmy.com';

// ─── Helpers ──────────────────────────────────────────────────────
function fmtDiscount(d: BrowseDeal): string {
  const v = d.discount_value;
  if (d.discount_type === 'percent')   return `${v}% OFF`;
  if (d.discount_type === 'fixed')     return `$${v} OFF`;
  if (d.discount_type === 'bogo')      return 'BOGO';
  if (d.discount_type === 'free_item') return 'FREE';
  return String(v);
}

function fmtTime(s: number | null, e: number | null): string {
  if (s == null || e == null) return '';
  const h12 = (h: number) => `${h > 12 ? h - 12 : h || 12}${h < 12 ? 'am' : 'pm'}`;
  return `${h12(s)}–${h12(e)}`;
}

// Live countdown — pass the current `now` timestamp so the component re-renders
function fmtCountdown(expiresAt: string | null, now: number): { text: string; urgent: boolean; countdown: boolean } | null {
  if (!expiresAt) return null;
  const ms = new Date(expiresAt).getTime() - now;
  if (ms < 0) return { text: 'Expired', urgent: true, countdown: false };

  const totalSec = Math.floor(ms / 1000);
  const days     = Math.floor(totalSec / 86400);
  const hours    = Math.floor((totalSec % 86400) / 3600);
  const mins     = Math.floor((totalSec % 3600) / 60);
  const secs     = totalSec % 60;

  if (totalSec < 3600) {
    // Under 1 hour — show live MM:SS
    return {
      text: `${String(mins).padStart(2,'0')}:${String(secs).padStart(2,'0')}`,
      urgent: true,
      countdown: true,
    };
  }
  if (hours < 6 && days === 0) {
    return { text: `${hours}h ${mins}m left`, urgent: true, countdown: true };
  }
  if (days === 0) return { text: 'Expires today', urgent: true, countdown: false };
  if (days === 1) return { text: 'Expires tomorrow', urgent: false, countdown: false };
  return { text: `${days}d left`, urgent: false, countdown: false };
}

// ─── Page ─────────────────────────────────────────────────────────
export default function DealsPage() {
  const [deals,      setDeals]      = useState<BrowseDeal[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [search,     setSearch]     = useState('');
  const [debSearch,  setDebSearch]  = useState('');
  const [category,   setCategory]   = useState('all');
  const [userLoc,    setUserLoc]    = useState<UserLocation | null>(null);
  const [radius,     setRadius]     = useState(25);
  const [locLabel,   setLocLabel]   = useState('');
  const [locLoading, setLocLoading] = useState(false);
  const [copiedCode, setCopiedCode] = useState('');
  const [expandedQR, setExpandedQR] = useState<string | null>(null);
  const [now,        setNow]        = useState(() => Date.now());
  const [sortBy,     setSortBy]     = useState<'distance'|'newest'|'popular'>('distance');

  const searchRef = useRef<HTMLInputElement>(null);

  // Live clock — drives countdown timers
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Search debounce
  useEffect(() => {
    const t = setTimeout(() => setDebSearch(search), 350);
    return () => clearTimeout(t);
  }, [search]);

  // Geolocation + reverse geocode
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    setLocLoading(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords: { latitude: lat, longitude: lng } }) => {
        setUserLoc({ lat, lng });
        const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
        if (key) {
          try {
            const r = await fetch(
              `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&result_type=locality&key=${key}`
            );
            const d = await r.json();
            if (d.results?.[0]?.formatted_address) setLocLabel(d.results[0].formatted_address);
          } catch { /* silent */ }
        }
        setLocLoading(false);
      },
      () => setLocLoading(false),
      { timeout: 8000, maximumAge: 300_000 },
    );
  }, []);

  // Fetch — sends lat/lng/radius to API for PostGIS filtering
  const fetchDeals = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (debSearch)      p.set('q', debSearch);
      if (category !== 'all') p.set('category', category);
      if (userLoc) {
        p.set('lat',    String(userLoc.lat));
        p.set('lng',    String(userLoc.lng));
        p.set('radius', String(radius));
      }
      const res = await fetch(`/api/deals/public?${p}`);
      if (!res.ok) throw new Error('fetch failed');
      const { deals: rows } = await res.json();
      setDeals(rows ?? []);
    } catch {
      setDeals([]);
    } finally {
      setLoading(false);
    }
  }, [debSearch, category, userLoc, radius]);

  useEffect(() => { fetchDeals(); }, [fetchDeals]);

  // Sort client-side (distance already sorted by PostGIS when location active)
  const sorted = [...deals].sort((a, b) => {
    if (sortBy === 'newest')  return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    if (sortBy === 'popular') return (b.redemptions || 0) - (a.redemptions || 0);
    // distance: server already sorted when location active; newest fallback otherwise
    if (a._distanceMi != null && b._distanceMi != null) return a._distanceMi - b._distanceMi;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code).catch(() => {});
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(c => c === code ? '' : c), 2000);
  };

  // ── Render ──────────────────────────────────────────────────────
  return (
    <main className="browse-page">
      <VisitTracker page="deals" />
      <Navigation />

      {/* ── Hero ───────────────────────────────────────────────── */}
      <div className="browse-hero">
        <div className="browse-hero-inner">
          <div className="browse-eyebrow">
            <span className="browse-eyebrow-dot" />
            <span>Live Deals Near You</span>
          </div>
          <h1 className="browse-hero-title">Discover Local Deals</h1>
          <p className="browse-hero-sub">Scan a QR code · Copy a code · Save at checkout</p>
          <div className="browse-search-wrap">
            <span className="browse-search-icon">🔍</span>
            <input
              ref={searchRef}
              className="browse-search"
              type="search"
              inputMode="search"
              placeholder="Search deals, restaurants, services…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            {search && (
              <button className="browse-search-clear" onClick={() => setSearch('')} aria-label="Clear">✕</button>
            )}
          </div>
        </div>
      </div>

      {/* ── Filter bar ─────────────────────────────────────────── */}
      <div className="browse-filters-bar">
        <div className="browse-filters-inner">

          {/* Category + sort row */}
          <div className="browse-filter-row">
            <div className="browse-cat-pills">
              {CATEGORIES.map(c => (
                <button
                  key={c.key}
                  className={`browse-cat-pill${category === c.key ? ' active' : ''}`}
                  onClick={() => setCategory(c.key)}
                >
                  <span>{c.emoji}</span> {c.label}
                </button>
              ))}
            </div>
            <div className="browse-sort-wrap">
              <select
                className="browse-sort-select"
                value={sortBy}
                onChange={e => setSortBy(e.target.value as typeof sortBy)}
              >
                <option value="distance">📍 Nearest</option>
                <option value="newest">🕐 Newest</option>
                <option value="popular">🔥 Popular</option>
              </select>
            </div>
          </div>

          {/* Location + radius row */}
          <div className="browse-loc-row">
            <div className="browse-loc-chip">
              {locLoading ? (
                <><span>⟳</span><span className="browse-loc-text">Detecting location…</span></>
              ) : userLoc ? (
                <><span>📍</span><span className="browse-loc-text">{locLabel || 'Your location'}</span></>
              ) : (
                <><span>📍</span><span className="browse-loc-text browse-loc-text--muted">Enable location for nearby deals</span></>
              )}
            </div>
            {userLoc && (
              <div className="browse-radius-pills">
                {RADII.map(r => (
                  <button
                    key={r}
                    className={`browse-radius-pill${radius === r ? ' active' : ''}`}
                    onClick={() => setRadius(r)}
                  >{r} mi</button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Results ────────────────────────────────────────────── */}
      <div className="browse-results-wrap">

        {!loading && (
          <div className="browse-results-meta">
            <span className="browse-live-dot" />
            {sorted.length === 0
              ? 'No deals found'
              : `${sorted.length} deal${sorted.length !== 1 ? 's' : ''} found${locLabel ? ` near ${locLabel}` : ''}`
            }
            {userLoc && <span className="browse-postgis-badge">📡 PostGIS</span>}
          </div>
        )}

        {loading ? (
          <div className="browse-grid">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="browse-card browse-skeleton-card">
                <div className="browse-skeleton-banner" />
                <div className="browse-card-body">
                  <div className="browse-skeleton-line" style={{ width: '55%' }} />
                  <div className="browse-skeleton-line" style={{ width: '80%', marginTop: 8 }} />
                  <div className="browse-skeleton-line" style={{ width: '40%', marginTop: 8 }} />
                </div>
              </div>
            ))}
          </div>

        ) : sorted.length === 0 ? (
          <div className="browse-empty">
            <div className="browse-empty-icon">🗺️</div>
            <div className="browse-empty-title">No deals found</div>
            <div className="browse-empty-sub">
              {userLoc
                ? `No deals within ${radius} miles. Try a wider radius or different category.`
                : 'Try a different keyword or category.'}
            </div>
            {(search || category !== 'all') && (
              <button
                className="browse-cat-pill active"
                style={{ marginTop: 20 }}
                onClick={() => { setSearch(''); setCategory('all'); }}
              >
                Clear filters
              </button>
            )}
          </div>

        ) : (
          <div className="browse-grid">
            {sorted.map(deal => {
              const cat      = deal.category || 'restaurant';
              const gradient = BANNER_GRADIENT[cat] ?? BANNER_GRADIENT.restaurant;
              const emoji    = CAT_EMOJI[cat] ?? '🏪';
              const discount = fmtDiscount(deal);
              const schedule = fmtTime(deal.time_start_hour, deal.time_end_hour);
              const expiry   = fmtCountdown(deal.expires_at, now);
              const distMi   = deal._distanceMi;
              const distLabel = distMi != null
                ? distMi < 0.1 ? 'Here' : `${distMi.toFixed(1)} mi`
                : null;
              const redeemUrl = `${APP_URL}/r/${deal.coupon_code}?via=qr`;

              return (
                <div key={deal.id} className="browse-card">

                  {/* Banner */}
                  <div className="browse-card-banner" style={{ background: gradient }}>
                    <span className="browse-card-emoji">{emoji}</span>
                    <div className="browse-card-badges">
                      {distLabel && <span className="browse-dist-badge">📍 {distLabel}</span>}
                      {expiry && (
                        <span className={`browse-expiry-badge${expiry.urgent ? ' urgent' : ''}${expiry.countdown ? ' countdown' : ''}`}>
                          {expiry.countdown ? '⏱' : '⏳'} {expiry.text}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Body */}
                  <div className="browse-card-body">
                    <div className="browse-card-biz">
                      {deal.vendors?.business_name ?? 'Local Business'}
                      <span className="browse-card-cat"> · {cat.charAt(0).toUpperCase() + cat.slice(1)}</span>
                    </div>
                    <div className="browse-card-title">{deal.title}</div>

                    <div className="browse-card-meta-row">
                      <span className="browse-discount-badge">{discount}</span>
                      {schedule && <span className="browse-schedule-badge">⏱ {schedule}</span>}
                    </div>

                    {/* Coupon code */}
                    <div className="browse-coupon-row">
                      <span className="browse-coupon-code">{deal.coupon_code}</span>
                      <button
                        className={`browse-copy-btn${copiedCode === deal.coupon_code ? ' copied' : ''}`}
                        onClick={() => copyCode(deal.coupon_code)}
                      >
                        {copiedCode === deal.coupon_code ? '✓ Copied!' : 'Copy'}
                      </button>
                    </div>

                    {deal.description && (
                      <p className="browse-card-desc">{deal.description}</p>
                    )}
                  </div>

                  {/* Footer: QR + redemption count */}
                  <div className="browse-card-foot">
                    <button
                      className="browse-qr-wrap"
                      onClick={() => setExpandedQR(expandedQR === deal.id ? null : deal.id)}
                      aria-label="Enlarge QR code"
                      title="Tap to enlarge"
                    >
                      <svg width="30" height="30" viewBox="0 0 26 26" fill="none" aria-hidden="true">
                        <rect x="2" y="2" width="9" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.8" fill="none"/>
                        <rect x="4.5" y="4.5" width="4" height="4" rx="0.5" fill="currentColor"/>
                        <rect x="15" y="2" width="9" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.8" fill="none"/>
                        <rect x="17.5" y="4.5" width="4" height="4" rx="0.5" fill="currentColor"/>
                        <rect x="2" y="15" width="9" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.8" fill="none"/>
                        <rect x="4.5" y="17.5" width="4" height="4" rx="0.5" fill="currentColor"/>
                        <rect x="15" y="15" width="4" height="4" rx="0.5" fill="currentColor"/>
                        <rect x="21" y="15" width="4" height="4" rx="0.5" fill="currentColor"/>
                        <rect x="15" y="21" width="4" height="4" rx="0.5" fill="currentColor"/>
                        <rect x="21" y="21" width="4" height="4" rx="0.5" fill="currentColor"/>
                      </svg>
                    </button>
                    {deal.redemptions > 0 && (
                      <span className="browse-redemption-count">🎉 {deal.redemptions.toLocaleString()} redeemed</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* QR modal — outside the card grid so CSS transforms don't create a new fixed containing block */}
      {(() => {
        const deal = sorted.find(d => d.id === expandedQR);
        if (!deal) return null;
        const redeemUrl = `${process.env.NEXT_PUBLIC_APP_URL || ''}/r/${deal.coupon_code}?via=qr`;
        const exp = deal.expires_at ? new Date(deal.expires_at) : null;
        const expiry = exp
          ? { text: `Expires ${exp.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`, urgent: exp.getTime() - Date.now() < 3 * 86400_000 }
          : null;
        return (
          <div className="browse-qr-expanded" onClick={() => setExpandedQR(null)}>
            <div className="browse-qr-expanded-inner" onClick={e => e.stopPropagation()}>
              <div className="browse-qr-expanded-biz">{deal.vendors?.business_name}</div>
              <div className="browse-qr-expanded-title">Scan to redeem</div>
              <QRCode value={redeemUrl} size={200} bgColor="#ffffff" fgColor="#050F1E" level="H" />
              <div className="browse-qr-expanded-code">{deal.coupon_code}</div>
              <div className="browse-qr-expanded-deal">{deal.title}</div>
              {expiry && (
                <div className={`browse-qr-expanded-expiry${expiry.urgent ? ' urgent' : ''}`}>
                  {expiry.urgent ? '⏱' : '⏳'} {expiry.text}
                </div>
              )}
              <button className="browse-qr-close" onClick={() => setExpandedQR(null)}>✕ Close</button>
            </div>
          </div>
        );
      })()}

      <Footer />
    </main>
  );
}
