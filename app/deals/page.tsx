'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import QRCode from 'react-qr-code';

// ─── Types ────────────────────────────────────────────────────────
interface VendorInfo {
  business_name: string;
  location_lat: number;
  location_lng: number;
  zip_code: string;
  website?: string;
  etsy_shop_id?: string;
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
  _distanceMi?: number;
}

interface UserLocation {
  lat: number;
  lng: number;
}

// ─── Constants ────────────────────────────────────────────────────
const CATEGORIES = [
  { key: 'all',        label: 'All Deals',  emoji: '✨' },
  { key: 'restaurant', label: 'Restaurant', emoji: '🍽️' },
  { key: 'retail',     label: 'Retail',     emoji: '🛍️' },
  { key: 'service',    label: 'Service',    emoji: '🔧' },
  { key: 'grocery',    label: 'Grocery',    emoji: '🥦' },
];

const RADII = [5, 10, 25, 50];

const BANNER_GRADIENT: Record<string, string> = {
  restaurant: 'linear-gradient(135deg, #C0392B, #E74C3C)',
  retail:     'linear-gradient(135deg, #4C1D95, #7C3AED)',
  service:    'linear-gradient(135deg, #0F766E, #14B8A6)',
  grocery:    'linear-gradient(135deg, #15803D, #22C55E)',
};

const CAT_EMOJI: Record<string, string> = {
  restaurant: '🍽️', retail: '🛍️', service: '🔧', grocery: '🥦',
};

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://pmmy.com';

// ─── Helpers ─────────────────────────────────────────────────────
function haversineMi(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 3958.8;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function fmtDiscount(d: BrowseDeal): string {
  const v = d.discount_value;
  if (d.discount_type === 'percent')   return `${v}% OFF`;
  if (d.discount_type === 'fixed')     return `$${v} OFF`;
  if (d.discount_type === 'bogo')      return 'BOGO';
  if (d.discount_type === 'free_item') return 'FREE';
  return String(v);
}

function fmtTime(start: number | null, end: number | null): string {
  if (start == null || end == null) return '';
  const h12 = (h: number) => `${h > 12 ? h - 12 : h || 12}${h < 12 ? 'am' : 'pm'}`;
  return `${h12(start)}–${h12(end)}`;
}

function fmtExpiry(expires_at: string | null): { text: string; urgent: boolean } | null {
  if (!expires_at) return null;
  const ms = new Date(expires_at).getTime() - Date.now();
  if (ms < 0) return { text: 'Expired', urgent: true };
  const days  = Math.floor(ms / (1000 * 60 * 60 * 24));
  const hours = Math.floor((ms % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  if (days === 0 && hours < 6) return { text: `Expires in ${hours}h`, urgent: true };
  if (days === 0)              return { text: 'Expires today',         urgent: true };
  if (days === 1)              return { text: 'Expires tomorrow',      urgent: false };
  return { text: `${days} days left`, urgent: false };
}

// ─── Page component ───────────────────────────────────────────────
export default function DealsPage() {
  const [deals, setDeals]             = useState<BrowseDeal[]>([]);
  const [loading, setLoading]         = useState(true);
  const [search, setSearch]           = useState('');
  const [debouncedSearch, setDeb]     = useState('');
  const [category, setCategory]       = useState('all');
  const [userLoc, setUserLoc]         = useState<UserLocation | null>(null);
  const [radius, setRadius]           = useState(25);
  const [locLabel, setLocLabel]       = useState('');
  const [locLoading, setLocLoading]   = useState(false);
  const [copiedCode, setCopiedCode]   = useState('');
  const [expandedQR, setExpandedQR]   = useState<string | null>(null);

  const searchRef = useRef<HTMLInputElement>(null);

  // ── Debounce search ─────────────────────────────────────────────
  useEffect(() => {
    const t = setTimeout(() => setDeb(search), 350);
    return () => clearTimeout(t);
  }, [search]);

  // ── Browser geolocation ─────────────────────────────────────────
  useEffect(() => {
    if (!navigator.geolocation) return;
    setLocLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        setUserLoc({ lat, lng });
        const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
        if (key) {
          try {
            const r = await fetch(
              `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&result_type=locality&key=${key}`
            );
            const data = await r.json();
            if (data.results?.[0]?.formatted_address) {
              setLocLabel(data.results[0].formatted_address);
            }
          } catch { /* keep silent */ }
        }
        setLocLoading(false);
      },
      () => setLocLoading(false),
      { timeout: 8000, maximumAge: 300_000 },
    );
  }, []);

  // ── Fetch deals ─────────────────────────────────────────────────
  const fetchDeals = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set('q', debouncedSearch);
      if (category !== 'all') params.set('category', category);
      const res = await fetch(`/api/deals/public?${params}`);
      if (!res.ok) throw new Error('fetch failed');
      const { deals: rows } = await res.json();
      setDeals(rows ?? []);
    } catch {
      setDeals([]);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, category]);

  useEffect(() => { fetchDeals(); }, [fetchDeals]);

  // ── Computed: attach distance + sort ────────────────────────────
  const displayDeals = (() => {
    const mapped = deals.map(d => {
      const v = d.vendors;
      const distMi = (userLoc && v)
        ? haversineMi(userLoc.lat, userLoc.lng, Number(v.location_lat), Number(v.location_lng))
        : undefined;
      return { ...d, _distanceMi: distMi };
    });

    if (userLoc) {
      // Filter to radius, then sort nearest first
      return mapped
        .filter(d => d._distanceMi == null || d._distanceMi <= radius)
        .sort((a, b) => (a._distanceMi ?? 9999) - (b._distanceMi ?? 9999));
    }

    return mapped;
  })();

  // ── Copy coupon code ─────────────────────────────────────────────
  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code).catch(() => {});
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(c => c === code ? '' : c), 2000);
  };

  // ─── Render ───────────────────────────────────────────────────────
  return (
    <main className="browse-page">

      {/* ── Hero bar ─────────────────────────────────────────────── */}
      <div className="browse-hero">
        <div className="browse-hero-inner">
          <h1 className="browse-hero-title">🗺️ Browse Local Deals</h1>
          <p className="browse-hero-sub">Scan · Save · Redeem at local businesses near you</p>
          <div className="browse-search-wrap">
            <span className="browse-search-icon">🔍</span>
            <input
              ref={searchRef}
              className="browse-search"
              type="text"
              placeholder="Search deals, restaurants, services…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            {search && (
              <button className="browse-search-clear" onClick={() => setSearch('')}>✕</button>
            )}
          </div>
        </div>
      </div>

      {/* ── Filter bar ───────────────────────────────────────────── */}
      <div className="browse-filters-bar">
        <div className="browse-filters-inner">

          {/* Category pills */}
          <div className="browse-cat-pills">
            {CATEGORIES.map(c => (
              <button
                key={c.key}
                className={`browse-cat-pill${category === c.key ? ' active' : ''}`}
                onClick={() => setCategory(c.key)}
              >{c.emoji} {c.label}</button>
            ))}
          </div>

          {/* Location + radius */}
          <div className="browse-loc-row">
            <div className="browse-loc-chip">
              <span>📍</span>
              <span className="browse-loc-text">
                {locLoading ? 'Detecting…' : locLabel || 'Location'}
              </span>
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

      {/* ── Results ──────────────────────────────────────────────── */}
      <div className="browse-results-wrap">

        {/* Results count */}
        {!loading && (
          <div className="browse-results-meta">
            <span className="browse-live-dot" />
            {displayDeals.length === 0
              ? 'No deals found'
              : `${displayDeals.length} deal${displayDeals.length !== 1 ? 's' : ''} found${locLabel ? ` near ${locLabel}` : ''}`
            }
          </div>
        )}

        {/* Skeleton */}
        {loading ? (
          <div className="browse-grid">
            {[1, 2, 3, 4, 5, 6].map(i => (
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
        ) : displayDeals.length === 0 ? (
          <div className="browse-empty">
            <div className="browse-empty-icon">🗺️</div>
            <div className="browse-empty-title">No deals match your search</div>
            <div className="browse-empty-sub">Try a different keyword, category, or wider radius.</div>
            {(search || category !== 'all') && (
              <button className="browse-cat-pill active" style={{ marginTop: 16 }}
                onClick={() => { setSearch(''); setCategory('all'); }}>
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="browse-grid">
            {displayDeals.map(deal => {
              const cat       = deal.category || 'restaurant';
              const gradient  = BANNER_GRADIENT[cat] ?? BANNER_GRADIENT.restaurant;
              const emoji     = CAT_EMOJI[cat] ?? '🏪';
              const discount  = fmtDiscount(deal);
              const schedule  = fmtTime(deal.time_start_hour, deal.time_end_hour);
              const expiry    = fmtExpiry(deal.expires_at);
              const distLabel = deal._distanceMi != null
                ? deal._distanceMi < 0.1 ? 'Here' : `${deal._distanceMi.toFixed(1)} mi`
                : null;
              const redeemUrl = `${APP_URL}/r/${deal.coupon_code}?via=qr`;

              return (
                <div key={deal.id} className="browse-card">

                  {/* Banner */}
                  <div className="browse-card-banner" style={{ background: gradient }}>
                    <span className="browse-card-emoji">{emoji}</span>
                    <div className="browse-card-badges">
                      {distLabel && <span className="browse-dist-badge">{distLabel}</span>}
                      {expiry && (
                        <span className={`browse-expiry-badge${expiry.urgent ? ' urgent' : ''}`}>
                          ⏳ {expiry.text}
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

                    {/* Coupon code + copy */}
                    <div className="browse-coupon-row">
                      <span className="browse-coupon-code">{deal.coupon_code}</span>
                      <button
                        className={`browse-copy-btn${copiedCode === deal.coupon_code ? ' copied' : ''}`}
                        onClick={() => copyCode(deal.coupon_code)}
                      >
                        {copiedCode === deal.coupon_code ? '✓ Copied' : 'Copy'}
                      </button>
                    </div>

                    {deal.description && (
                      <div className="browse-card-desc">{deal.description}</div>
                    )}
                  </div>

                  {/* Footer: QR + CTA */}
                  <div className="browse-card-foot">
                    <div
                      className="browse-qr-wrap"
                      onClick={() => setExpandedQR(expandedQR === deal.id ? null : deal.id)}
                      title="Click to enlarge QR"
                    >
                      <QRCode
                        value={redeemUrl}
                        size={48}
                        bgColor="#ffffff"
                        fgColor="#050F1E"
                        level="M"
                      />
                    </div>
                    <div className="browse-foot-right">
                      {deal.redemptions > 0 && (
                        <span className="browse-redemption-count">{deal.redemptions} redeemed</span>
                      )}
                      <a
                        href={`/r/${deal.coupon_code}`}
                        className="browse-get-btn"
                        target="_blank"
                        rel="noopener noreferrer"
                      >Get Deal →</a>
                    </div>
                  </div>

                  {/* Expanded QR overlay */}
                  {expandedQR === deal.id && (
                    <div className="browse-qr-expanded" onClick={() => setExpandedQR(null)}>
                      <div className="browse-qr-expanded-inner" onClick={e => e.stopPropagation()}>
                        <div className="browse-qr-expanded-title">Scan to redeem</div>
                        <QRCode value={redeemUrl} size={200} bgColor="#ffffff" fgColor="#050F1E" level="H" />
                        <div className="browse-qr-expanded-code">{deal.coupon_code}</div>
                        <button className="browse-qr-close" onClick={() => setExpandedQR(null)}>✕ Close</button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
