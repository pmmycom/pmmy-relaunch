'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import QRCode from 'react-qr-code';
import { createBrowserClient } from '@supabase/ssr';

// ─── Types ────────────────────────────────────────────────────────
interface VendorInfo {
  business_name: string;
  location_lat: number;
  location_lng: number;
  zip_code: string;
}

interface PublicDeal {
  id: string;
  title: string;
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
  created_at: string;
  vendors: VendorInfo | null;
  _distanceMi?: number;
  _isNew?: boolean;
}

interface UserLocation {
  lat: number;
  lng: number;
  label: string;
}

// ─── Constants ────────────────────────────────────────────────────
const BANNER_GRADIENT: Record<string, string> = {
  restaurant: 'linear-gradient(135deg, #C0392B, #E74C3C)',
  retail:     'linear-gradient(135deg, #4C1D95, #7C3AED)',
  service:    'linear-gradient(135deg, #0F766E, #14B8A6)',
  grocery:    'linear-gradient(135deg, #15803D, #22C55E)',
};

const CAT_EMOJI: Record<string, string> = {
  restaurant: '🍽️', retail: '🛍️', service: '🔧', grocery: '🥦',
};

// ─── Helpers ─────────────────────────────────────────────────────
function haversineMi(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 3958.8; // Earth radius in miles
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function fmtDiscount(d: PublicDeal): string {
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
  return `⏱ ${h12(start)}–${h12(end)}`;
}

function isNewDeal(created_at: string): boolean {
  return Date.now() - new Date(created_at).getTime() < 60 * 60 * 1000; // last 1 hour
}

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://pmmy.com';

// ─── Main component ───────────────────────────────────────────────
export function Deals() {
  const [deals, setDeals] = useState<PublicDeal[]>([]);
  const [loading, setLoading] = useState(true);
  const [userLoc, setUserLoc] = useState<UserLocation | null>(null);
  const [expandedQR, setExpandedQR] = useState<string | null>(null);

  // ── Fetch deals ─────────────────────────────────────────────────
  const fetchDeals = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/deals/public');
      if (!res.ok) throw new Error('fetch failed');
      const { deals: rows } = await res.json();
      setDeals(rows ?? []);
    } catch {
      setDeals([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchDeals(); }, [fetchDeals]);

  // ── Supabase Realtime — new deals ───────────────────────────────
  useEffect(() => {
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    );

    const channel = supabase
      .channel(`public-deals-${Date.now()}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'deals' },
        async (payload) => {
          const row = payload.new as { is_active: boolean; id: string };
          if (!row.is_active) return;
          const res = await fetch('/api/deals/public');
          if (res.ok) {
            const { deals: rows } = await res.json();
            setDeals(rows ?? []);
          }
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  // ── Browser geolocation (silent — used only for proximity sort) ──
  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        setUserLoc({ lat, lng, label: '' });
      },
      () => { /* permission denied or unavailable — skip sorting */ },
      { timeout: 6000, maximumAge: 300_000 }
    );
  }, []);

  // ── Computed: sort by distance ───────────────────────────────────
  const displayDeals = (() => {
    const mapped = deals.map(d => {
      const v = d.vendors;
      const distMi = (userLoc && v)
        ? haversineMi(userLoc.lat, userLoc.lng, Number(v.location_lat), Number(v.location_lng))
        : undefined;
      return { ...d, _distanceMi: distMi, _isNew: isNewDeal(d.created_at) };
    });

    if (userLoc) {
      mapped.sort((a, b) => (a._distanceMi ?? 9999) - (b._distanceMi ?? 9999));
    }

    return mapped.slice(0, 8);
  })();

  // ─── Render ───────────────────────────────────────────────────────
  return (
    <section id="deals" className="deals-section">
      {/* Header */}
      <div className="reveal">
        <span className="section-tag">Featured Today</span>
        <h2 className="section-h">Hot Deals Near You</h2>
        <p className="section-sub">
          Updated in real-time · New deals posted every hour by local businesses.
        </p>
      </div>

      {/* Deal grid */}
      {loading ? (
        <div className="deals-grid">
          {[1, 2, 3].map(i => (
            <div key={i} className="deal-card deals-skeleton-card">
              <div className="deals-skeleton-banner" />
              <div className="deal-body">
                <div className="deals-skeleton-line" style={{ width: '60%' }} />
                <div className="deals-skeleton-line" style={{ width: '80%', marginTop: 8 }} />
                <div className="deals-skeleton-line" style={{ width: '40%', marginTop: 8 }} />
              </div>
            </div>
          ))}
        </div>
      ) : displayDeals.length === 0 ? (
        <div className="deals-empty">
          <div className="deals-empty-icon">🗺️</div>
          <div className="deals-empty-title">No deals yet — check back soon!</div>
          <div className="deals-empty-sub">Local businesses are adding deals. Refresh to see the latest.</div>
        </div>
      ) : (
        <div className="deals-grid">
          {displayDeals.map((deal) => {
            const cat       = deal.category || 'restaurant';
            const gradient  = BANNER_GRADIENT[cat] ?? BANNER_GRADIENT.restaurant;
            const emoji     = CAT_EMOJI[cat] ?? '🏪';
            const discount  = fmtDiscount(deal);
            const schedule  = fmtTime(deal.time_start_hour, deal.time_end_hour);
            const distLabel = deal._distanceMi != null
              ? deal._distanceMi < 0.1 ? 'Here' : `${deal._distanceMi.toFixed(1)} mi`
              : null;

            const redeemUrl = `${APP_URL}/r/${deal.coupon_code}?via=qr`;

            return (
              <div key={deal.id} className={`deal-card${deal._isNew ? ' deals-card-new' : ''}`}>
                {/* Banner */}
                <div className="deal-banner" style={{ background: gradient }}>
                  <span className="deal-banner-emoji">{emoji}</span>
                  {distLabel && (
                    <span className="deal-dist-badge" style={{ display: 'none' }}>{distLabel}</span>
                  )}
                  {deal._isNew && <span className="deal-new-badge">NEW</span>}
                </div>

                {/* Body */}
                <div className="deal-body">
                  <div className="deal-biz">
                    {deal.vendors?.business_name ?? 'Local Business'} · {cat.charAt(0).toUpperCase() + cat.slice(1)}
                  </div>
                  <div className="deal-title">{deal.title}</div>
                  <div className="deal-discount">
                    {discount}
                    {schedule && <span className="deal-badge">{schedule}</span>}
                  </div>
                </div>

                {/* Footer */}
                <div className="deal-foot">
                  <button
                    className="deal-qr-btn"
                    onClick={() => setExpandedQR(expandedQR === deal.id ? null : deal.id)}
                    aria-label="Show QR code"
                    title="Tap to show QR code"
                  >
                    <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden="true">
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
                  <span className="deal-meta">
                    {deal.redemptions > 0 ? `${deal.redemptions} redeemed` : ''}
                    {deal.expires_at
                      ? ` · Exp ${new Date(deal.expires_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
                      : ''}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* QR modal — rendered outside the card grid so no CSS transform contamination */}
      {(() => {
        const deal = displayDeals.find(d => d.id === expandedQR);
        if (!deal) return null;
        const redeemUrl = `${APP_URL}/r/${deal.coupon_code}?via=qr`;
        return (
          <div className="deal-qr-overlay" onClick={() => setExpandedQR(null)}>
            <div className="deal-qr-modal" onClick={e => e.stopPropagation()}>
              <div className="deal-qr-modal-biz">{deal.vendors?.business_name ?? 'Local Business'}</div>
              <div className="deal-qr-modal-label">Scan to redeem</div>
              <QRCode value={redeemUrl} size={180} bgColor="#ffffff" fgColor="#050F1E" level="H" />
              <div className="deal-qr-modal-code">{deal.coupon_code}</div>
              <div className="deal-qr-modal-title">{deal.title}</div>
              <button className="deal-qr-modal-close" onClick={() => setExpandedQR(null)}>✕ Close</button>
            </div>
          </div>
        );
      })()}

      {/* View all deals CTA */}
      <div className="deals-view-all">
        <Link href="/deals" className="deals-view-all-btn">
          View All Deals →
        </Link>
      </div>
    </section>
  );
}
