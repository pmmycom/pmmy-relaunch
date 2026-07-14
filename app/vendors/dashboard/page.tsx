'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { createBrowserClient } from '@supabase/ssr';
import { APP_ROUTES } from '@/lib/constants';

type Page = 'overview' | 'deals' | 'new-deal' | 'analytics' | 'integrations' | 'listings' | 'billing' | 'profile';
type DealStatus = 'Live' | 'Paused' | 'Expired' | 'Weekend';
type GoFn = (p: Page, deal?: DealRow) => void;
type Plan = 'free' | 'basic' | 'premium';

// ─── DB types ───────────────────────────────────────────────────
interface DbSubCategory { id: string; name: string; slug: string; }
interface DbCategory    { id: string; name: string; slug: string; subcategories: DbSubCategory[]; }

interface DealRow {
  id: string;
  title: string;
  description: string | null;
  discount_type: 'percent' | 'fixed' | 'bogo' | 'free_item';
  discount_value: number;
  coupon_code: string;
  category: string | null;
  views: number;
  redemptions: number;
  is_active: boolean;
  expires_at: string | null;
  starts_at: string | null;
  time_start_hour: number | null;
  time_end_hour: number | null;
  source: string;
  coupon_style: string | null;
}

interface RedemptionRow {
  id: string;
  deal_id: string;
  created_at: string;
  deals: { title: string; coupon_code: string } | null;
}

interface OverviewLiveData {
  deals: DealRow[];
  weeklyBars: number[];
  weeklyLabels: string[];
  activity: RedemptionRow[];
  loading: boolean;
  allTimeRedemptions: number;
  thisWeekRedemptions: number;
  lastWeekRedemptions: number;
}

const getDealStatus = (d: DealRow): DealStatus => {
  if (d.expires_at && new Date(d.expires_at) < new Date()) return 'Expired';
  if (!d.is_active) return 'Paused';
  return 'Live';
};

const fmt = (n: number) => n.toLocaleString();



const PAGE_META: Record<Page, { title: string; sub: string }> = {
  'overview':     { title:'Overview',         sub:"Welcome back! Here's what's happening today." },
  'deals':        { title:'My Deals',          sub:'Manage your active and scheduled deals.' },
  'new-deal':     { title:'Create Deal',       sub:'Fill in your deal details — AI generates the coupon.' },
  'analytics':    { title:'Analytics',         sub:'Track visits, redemptions, and performance.' },
  'integrations': { title:'Integrations',      sub:'Connect your store and payment accounts.' },
  'listings':     { title:'My Listings',       sub:'Synced products and discount codes from your Shopify store.' },
  'billing':      { title:'Billing',           sub:'Manage your subscription and payment method.' },
  'profile':      { title:'Business Profile',  sub:'Update your business information and settings.' },
};

const STATUS_CLASS: Record<DealStatus, string> = {
  Live:'dash-status-live', Paused:'dash-status-paused', Expired:'dash-status-expired', Weekend:'dash-status-scheduled',
};

// ─── Shared modal ───────────────────────────────────────────────
interface ModalProps { title: string; body: string; confirmLabel: string; confirmClass: string; onConfirm: () => void; onCancel: () => void; }
function ConfirmModal({ title, body, confirmLabel, confirmClass, onConfirm, onCancel }: ModalProps) {
  return (
    <div className="dash-modal-overlay" onClick={onCancel}>
      <div className="dash-modal" onClick={e => e.stopPropagation()}>
        <div className="dash-modal-title">{title}</div>
        <div className="dash-modal-body">{body}</div>
        <div className="dash-modal-actions">
          <button className="dash-topbar-btn dash-btn-ghost" onClick={onCancel}>Cancel</button>
          <button className={`dash-topbar-btn ${confirmClass}`} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

// ─── Toggle switch ──────────────────────────────────────────────
function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button className={`dash-toggle${on ? ' on' : ''}`} onClick={() => onChange(!on)} aria-pressed={on}>
      <span className="dash-toggle-thumb" />
    </button>
  );
}

// ─── Sidebar ────────────────────────────────────────────────────
const PLAN_ICON: Record<Plan, string> = { free: '✦', basic: '⭐', premium: '👑' };

function Sidebar({ active, go, open, onClose, plan, businessName, logoUrl, activeDeals, connectedIntegrations, shopifyConnected }: {
  active: Page; go: GoFn; open: boolean; onClose: () => void;
  plan: Plan; businessName: string; logoUrl: string | null;
  activeDeals: number; connectedIntegrations: number; shopifyConnected: boolean;
}) {
  const locked = (requiredPlan: Plan) => {
    const order: Plan[] = ['free','basic','premium'];
    return order.indexOf(plan) < order.indexOf(requiredPlan);
  };

  const nav = (p: Page) => { go(p); onClose(); };

  return (
    <>
      {open && <div className="dash-sidebar-overlay" onClick={onClose} />}
      <aside className={`dash-sidebar${open ? ' dash-sidebar--open' : ''}`}>
        <div className="dash-sidebar-logo">
          <Image src="/pmmy-logo.png" alt="PMMY.com" width={120} height={36} priority />
          <div className="dash-logo-sub">Post Marketing Materials Your Way</div>
          <div className="dash-logo-sub" style={{ opacity:0.45, fontSize:'0.6rem' }}>Vendor Dashboard</div>
        </div>

        <div className="dash-sidebar-vendor">
          <div className="dash-vendor-avatar" style={{ overflow:'hidden' }}>
            {logoUrl
              ? <img src={logoUrl} alt={businessName} style={{ width:'100%', height:'100%', objectFit:'cover', borderRadius:'50%' }} />
              : '🏪'
            }
          </div>
          <div>
            <div className="dash-vendor-name">{businessName || 'Your Business'}</div>
            <div className="dash-vendor-tier">{PLAN_ICON[plan]} {plan.toUpperCase()}</div>
          </div>
        </div>

        <nav className="dash-sidebar-nav">
          <div className="dash-nav-label">Main</div>
          {([
            { id:'overview',  icon:'📊', label:'Overview' },
            { id:'deals',     icon:'🏷️', label:'My Deals', badge: activeDeals > 0 ? String(activeDeals) : null, badgeClass:'green' },
            { id:'new-deal',  icon:'✨', label:'Create Deal' },
            { id:'analytics', icon:'📈', label:'Analytics', req:'basic' as Plan },
          ] as const).map(item => {
            const isLocked = 'req' in item && locked(item.req);
            return (
              <div
                key={item.id}
                className={`dash-nav-item${active === item.id ? ' active' : ''}${isLocked ? ' locked' : ''}`}
                onClick={() => isLocked ? null : nav(item.id as Page)}
                title={isLocked ? 'Upgrade to Basic or higher' : undefined}
              >
                <span className="dash-nav-icon">{item.icon}</span>
                {item.label}
                {isLocked && <span className="dash-nav-lock">🔒</span>}
                {'badge' in item && !isLocked && item.badge && (
                  <span className={`dash-nav-badge ${item.badgeClass}`}>{item.badge}</span>
                )}
              </div>
            );
          })}

          <div className="dash-nav-label">Integrations</div>
          <div
            className={`dash-nav-item${active === 'integrations' ? ' active' : ''}`}
            onClick={() => nav('integrations')}
          >
            <span className="dash-nav-icon">🔗</span> Integrations
            {connectedIntegrations > 0 && <span className="dash-nav-badge">{connectedIntegrations}</span>}
          </div>
          {shopifyConnected && (
            <div
              className={`dash-nav-item${active === 'listings' ? ' active' : ''}`}
              onClick={() => nav('listings')}
            >
              <span className="dash-nav-icon">🛒</span> My Listings
            </div>
          )}

          <div className="dash-nav-label">Account</div>
          {([
            { id:'billing', icon:'💳', label:'Billing' },
            { id:'profile', icon:'🏪', label:'Business Profile' },
          ] as const).map(item => (
            <div
              key={item.id}
              className={`dash-nav-item${active === item.id ? ' active' : ''}`}
              onClick={() => nav(item.id as Page)}
            >
              <span className="dash-nav-icon">{item.icon}</span>
              {item.label}
            </div>
          ))}

          <div className="dash-nav-label">Session</div>
          <Link href={APP_ROUTES.LOGOUT} className="dash-nav-item">
            <span className="dash-nav-icon">🚪</span> Sign Out
          </Link>
        </nav>

        <div className="dash-sidebar-bottom">
          <div className="dash-upgrade-card">
            {plan === 'premium'
              ? <p>You&apos;re on <strong style={{ color:'var(--amber)' }}>Premium</strong>. Unlimited deals + time-of-day automation active.</p>
              : <p>Upgrade to <strong style={{ color:'var(--amber)' }}>Premium</strong> for unlimited deals and analytics.</p>
            }
            <button className="dash-upgrade-btn">Manage Subscription</button>
          </div>
        </div>
      </aside>
    </>
  );
}

// ─── Overview ───────────────────────────────────────────────────
const DONUT_COLORS = ['#0D9488', '#F59E0B', '#3B82F6'];
const C = 201; // circumference ≈ 2π×32

const relTime = (iso: string) => {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(iso).toLocaleDateString();
};

function Overview({ go, liveData }: { go: GoFn; liveData: OverviewLiveData }) {
  const { deals, weeklyBars, weeklyLabels, activity, loading, allTimeRedemptions, thisWeekRedemptions, lastWeekRedemptions } = liveData;

  // ── KPI ──────────────────────────────────────────────────────
  const totalVisits   = deals.reduce((s, d) => s + (d.views || 0), 0);
  const activeDeals   = deals.filter(d => d.is_active).length;
  const totalDeals    = deals.length;
  const revenue       = deals.reduce((s, d) =>
    d.discount_type === 'fixed' ? s + (d.discount_value * (d.redemptions || 0)) : s, 0);

  const redDelta = lastWeekRedemptions === 0
    ? (thisWeekRedemptions > 0 ? '+New' : '—')
    : `${thisWeekRedemptions >= lastWeekRedemptions ? '↑' : '↓'} ${Math.abs(Math.round(((thisWeekRedemptions - lastWeekRedemptions) / lastWeekRedemptions) * 100))}% vs last week`;
  const redDeltaClass = lastWeekRedemptions === 0 || thisWeekRedemptions >= lastWeekRedemptions ? 'dash-delta-up' : 'dash-delta-down';

  const kpi = [
    { icon:'👁️', iconClass:'dash-icon-amber', value: loading ? '—' : fmt(totalVisits),          label:'Total Visits',       delta:'Live',    deltaClass:'dash-delta-up' },
    { icon:'🏷️', iconClass:'dash-icon-teal',  value: loading ? '—' : String(activeDeals),        label:'Active Deals',       delta:`${totalDeals} total`, deltaClass:'dash-delta-up' },
    { icon:'💰', iconClass:'dash-icon-green', value: loading ? '—' : `$${fmt(revenue)}`,          label:'Revenue Driven',     delta:'Est. value', deltaClass:'dash-delta-up' },
    { icon:'🎫', iconClass:'dash-icon-blue',  value: loading ? '—' : fmt(allTimeRedemptions),     label:'Total Redemptions',  delta: loading ? '—' : redDelta, deltaClass: redDeltaClass },
  ]; 

  // ── Donut ─────────────────────────────────────────────────────
  const topByRed = [...deals].sort((a, b) => (b.redemptions||0) - (a.redemptions||0)).slice(0, 3);
  const redTotal = Math.max(topByRed.reduce((s, d) => s + (d.redemptions||0), 0), 1);
  let dashOffset = 0;
  const donutSegs = topByRed.map((d, i) => {
    const dash = Math.round(((d.redemptions||0) / redTotal) * C);
    const seg  = { dash, gap: C - dash, offset: -dashOffset, color: DONUT_COLORS[i], name: d.title, value: d.redemptions||0 };
    dashOffset += dash;
    return seg;
  });

  // ── Top Deals ────────────────────────────────────────────────
  const topDeals = [...deals]
    .map(d => ({
      name:     d.title,
      visits:   fmt(d.views || 0),
      redeemed: fmt(d.redemptions || 0),
      rate:     d.views ? ((( d.redemptions||0) / d.views) * 100).toFixed(1) + '%' : '0%',
      status:   getDealStatus(d),
    }))
    .sort((a, b) => parseFloat(b.rate) - parseFloat(a.rate))
    .slice(0, 5);

  return (
    <>
      {/* KPI cards */}
      <div className="dash-stats-grid">
        {kpi.map(s => (
          <div key={s.label} className="dash-stat-card">
            <div className="dash-stat-top">
              <div className={`dash-stat-icon ${s.iconClass}`}>{s.icon}</div>
              <span className={`dash-stat-delta ${s.deltaClass}`}>{s.delta}</span>
            </div>
            <div className={`dash-stat-value${loading ? ' dash-skeleton' : ''}`}>{s.value}</div>
            <div className="dash-stat-label">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Bar chart + Donut */}
      <div className="dash-col-7-5">
        <div className="dash-card">
          <div className="dash-card-header">
            <div>
              <div className="dash-card-title">📊 Redemptions — Last 7 Days</div>
              <div className="dash-card-sub">Daily coupon redemptions</div>
            </div>
            <span className="dash-pill dash-pill-teal">This Week</span>
          </div>
          {loading ? (
            <div className="dash-skeleton" style={{ height:80, borderRadius:6, margin:'12px 0' }} />
          ) : (
            <>
              <div className="dash-bar-chart">
                {weeklyBars.map((h, i) => (
                  <div key={i} className={`dash-bar${i === weeklyBars.length - 1 ? ' hi' : ''}`} style={{ height:`${Math.max(h, 4)}%` }} />
                ))}
              </div>
              <div className="dash-bar-labels">
                {weeklyLabels.map(l => <div key={l} className="dash-bar-label">{l}</div>)}
              </div>
            </>
          )}
        </div>

        <div className="dash-card">
          <div className="dash-card-header">
            <div>
              <div className="dash-card-title">🎯 Redemptions by Deal</div>
              <div className="dash-card-sub">All time</div>
            </div>
          </div>
          {loading ? (
            <div className="dash-skeleton" style={{ height:90, borderRadius:'50%', width:90, margin:'12px auto' }} />
          ) : donutSegs.length === 0 ? (
            <div style={{ color:'var(--muted)', fontSize:'0.82rem', textAlign:'center', padding:'20px 0' }}>No redemptions yet</div>
          ) : (
            <div className="dash-donut-wrap">
              <svg width="90" height="90" viewBox="0 0 90 90" className="dash-donut-svg">
                <circle cx="45" cy="45" r="32" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="14"/>
                {donutSegs.map((seg, i) => (
                  <circle key={i} cx="45" cy="45" r="32" fill="none"
                    stroke={seg.color} strokeWidth="14"
                    strokeDasharray={`${seg.dash} ${seg.gap}`}
                    strokeDashoffset={seg.offset}
                    transform="rotate(-90 45 45)"
                  />
                ))}
              </svg>
              <div className="dash-donut-legend">
                {donutSegs.map(seg => (
                  <div key={seg.name} className="dash-legend-item">
                    <div className="dash-legend-dot" style={{ background:seg.color }} />
                    <span className="dash-legend-label">{seg.name}</span>
                    <span className="dash-legend-val">{seg.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Top deals + Activity */}
      <div className="dash-two-col">
        <div className="dash-card">
          <div className="dash-card-header">
            <div>
              <div className="dash-card-title">🏆 Top Deals</div>
              <div className="dash-card-sub">Ranked by redemption rate</div>
            </div>
            <button className="dash-topbar-btn dash-btn-ghost" style={{ fontSize:'0.74rem', padding:'5px 10px' }} onClick={() => go('deals')}>View All</button>
          </div>
          {loading ? (
            <div className="dash-skeleton" style={{ height:80, borderRadius:6, marginTop:8 }} />
          ) : topDeals.length === 0 ? (
            <div style={{ color:'var(--muted)', fontSize:'0.82rem', padding:'16px 0' }}>No deals yet. <button className="dash-topbar-btn dash-btn-teal" style={{ marginLeft:8 }} onClick={() => go('new-deal')}>Create one →</button></div>
          ) : (
            <table className="dash-data-table" style={{ marginTop:'8px' }}>
              <thead><tr><th>Deal</th><th>Visits</th><th>Redeemed</th><th>Rate</th><th>Status</th></tr></thead>
              <tbody>
                {topDeals.map(d => (
                  <tr key={d.name}>
                    <td className="dash-td-bold">{d.name}</td>
                    <td>{d.visits}</td>
                    <td>{d.redeemed}</td>
                    <td><span className="dash-stat-delta dash-delta-up">{d.rate}</span></td>
                    <td><span className={`dash-deal-status ${STATUS_CLASS[d.status]}`}>{d.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="dash-card">
          <div className="dash-card-header">
            <div>
              <div className="dash-card-title">⚡ Recent Activity</div>
              <div className="dash-card-sub" style={{ display:'flex', alignItems:'center', gap:'6px' }}>
                <span className="dash-live-dot" />Live updates
              </div>
            </div>
          </div>
          <div className="dash-activity-feed">
            {loading && (
              <div className="dash-skeleton" style={{ height:60, borderRadius:6 }} />
            )}
            {!loading && activity.length === 0 && (
              <div style={{ color:'var(--muted)', fontSize:'0.82rem' }}>No redemptions yet.</div>
            )}
            {!loading && activity.map(a => (
              <div key={a.id} className="dash-activity-item">
                <div className="dash-activity-dot dash-a-green">🎫</div>
                <div>
                  <div className="dash-activity-main">
                    <strong>Coupon redeemed</strong>
                    {a.deals?.title ? ` — ${a.deals.title}` : ''}
                    {a.deals?.coupon_code ? <span style={{ color:'var(--muted)', fontSize:'0.75rem' }}> · {a.deals.coupon_code}</span> : null}
                  </div>
                  <div className="dash-activity-time">{relTime(a.created_at)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

// ─── My Deals ───────────────────────────────────────────────────
type DBModalState = { type: 'delete' | 'pause' | 'resume' | 'duplicate'; deal: DealRow } | null;

const fmtDiscount = (d: DealRow) => {
  switch (d.discount_type) {
    case 'percent':   return `${d.discount_value}% Off`;
    case 'fixed':     return `$${d.discount_value} Off`;
    case 'bogo':      return 'BOGO';
    case 'free_item': return 'Free Item';
    default:          return String(d.discount_value);
  }
};

const fmtSchedule = (d: DealRow) => {
  const h12 = (h: number) => h === 0 ? '12am' : h < 12 ? `${h}am` : h === 12 ? '12pm' : `${h - 12}pm`;
  if (d.time_start_hour != null && d.time_end_hour != null)
    return `${h12(d.time_start_hour)}–${h12(d.time_end_hour)} Daily`;
  if (d.expires_at)
    return `Expires ${new Date(d.expires_at).toLocaleDateString()}`;
  return 'Always active';
};

const DEALS_SELECT = 'id, title, description, discount_type, discount_value, coupon_code, category, views, redemptions, is_active, expires_at, starts_at, time_start_hour, time_end_hour, source, coupon_style';

function Deals({ go, vendorId, vendorCategory }: { go: GoFn; vendorId: string | null; vendorCategory: string }) {
  const [deals, setDeals]   = useState<DealRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | DealStatus>('all');
  const [page, setPage]     = useState(1);
  const [modal, setModal]   = useState<DBModalState>(null);
  const [acting, setActing] = useState(false);
  const [toast, setToast]   = useState('');
  const PER_PAGE = 5;

  const sb = () => createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  // Load deals from DB
  const loadDeals = async (vid: string) => {
    setLoading(true);
    const { data, error } = await sb().from('deals').select(DEALS_SELECT).eq('vendor_id', vid).order('created_at', { ascending: false });
    if (!error) setDeals((data || []) as DealRow[]);
    setLoading(false);
  };

  useEffect(() => {
    if (vendorId) loadDeals(vendorId);
    else setLoading(false);
  }, [vendorId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Derived status from DB fields
  const getStatus = (d: DealRow): DealStatus => {
    if (d.expires_at && new Date(d.expires_at) < new Date()) return 'Expired';
    if (!d.is_active) return 'Paused';
    return 'Live';
  };

  const filtered = deals.filter(d => {
    const matchSearch = d.title.toLowerCase().includes(search.toLowerCase());
    const matchFilter = filter === 'all' || getStatus(d) === filter;
    return matchSearch && matchFilter;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const paginated  = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const confirmAction = async () => {
    if (!modal || !vendorId || acting) return;
    const { type, deal } = modal;
    setActing(true);
    const supabase = sb();

    try {
      if (type === 'pause') {
        const { error } = await supabase.from('deals').update({ is_active: false }).eq('id', deal.id);
        if (error) throw error;
        setDeals(prev => prev.map(d => d.id === deal.id ? { ...d, is_active: false } : d));
        showToast(`"${deal.title}" paused.`);

      } else if (type === 'resume') {
        const { error } = await supabase.from('deals').update({ is_active: true }).eq('id', deal.id);
        if (error) throw error;
        setDeals(prev => prev.map(d => d.id === deal.id ? { ...d, is_active: true } : d));
        showToast(`"${deal.title}" is live again.`);

      } else if (type === 'delete') {
        const { error } = await supabase.from('deals').delete().eq('id', deal.id);
        if (error) throw error;
        setDeals(prev => prev.filter(d => d.id !== deal.id));
        showToast(`"${deal.title}" deleted.`);

      } else if (type === 'duplicate') {
        const newCode = `PMMY-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
        const { data, error } = await supabase.from('deals').insert({
          vendor_id:       vendorId,
          title:           `${deal.title} (Copy)`,
          description:     deal.description,
          discount_type:   deal.discount_type,
          discount_value:  deal.discount_value,
          coupon_code:     newCode,
          time_start_hour: deal.time_start_hour,
          time_end_hour:   deal.time_end_hour,
          source:          deal.source || 'manual',
          is_active:       false,
        }).select(DEALS_SELECT).single();
        if (error) throw error;
        setDeals(prev => [data as DealRow, ...prev]);
        showToast(`"${deal.title}" duplicated as draft.`);
      }
    } catch (err) {
      showToast(`Error: ${err instanceof Error ? err.message : 'Something went wrong'}`);
    } finally {
      setActing(false);
      setModal(null);
    }
  };

  const MODAL_CONFIG: Record<NonNullable<DBModalState>['type'], { title:string; body:(n:string)=>string; confirmLabel:string; confirmClass:string }> = {
    delete:    { title:'Delete Deal',    body: n => `Permanently delete "${n}"? This cannot be undone.`, confirmLabel:'Delete',    confirmClass:'dash-btn-danger' },
    pause:     { title:'Pause Deal',     body: n => `Pause "${n}"? It will stop showing to customers.`,  confirmLabel:'Pause',     confirmClass:'dash-btn-amber'  },
    resume:    { title:'Resume Deal',    body: n => `Resume "${n}"? It will go live again.`,              confirmLabel:'Resume',    confirmClass:'dash-btn-teal'   },
    duplicate: { title:'Duplicate Deal', body: n => `Duplicate "${n}" as a paused draft?`,               confirmLabel:'Duplicate', confirmClass:'dash-btn-teal'   },
  };

  const live    = deals.filter(d => getStatus(d) === 'Live').length;
  const paused  = deals.filter(d => getStatus(d) === 'Paused').length;
  const expired = deals.filter(d => getStatus(d) === 'Expired').length;

  return (
    <>
      {toast && <div className="dash-toast">{toast}</div>}
      {modal && (
        <ConfirmModal
          title={MODAL_CONFIG[modal.type].title}
          body={MODAL_CONFIG[modal.type].body(modal.deal.title)}
          confirmLabel={acting ? 'Working…' : MODAL_CONFIG[modal.type].confirmLabel}
          confirmClass={MODAL_CONFIG[modal.type].confirmClass}
          onConfirm={confirmAction}
          onCancel={() => { if (!acting) setModal(null); }}
        />
      )}

      <div className="dash-section-header">
        <div>
          <div className="dash-section-title">All Deals</div>
          <div className="dash-section-meta">
            {loading ? 'Loading…' : `${deals.length} total · ${live} active · ${paused} paused · ${expired} expired`}
          </div>
        </div>
        <button className="dash-topbar-btn dash-btn-teal" onClick={() => go('new-deal')}>+ Create New Deal</button>
      </div>

      {/* Search + filter */}
      <div className="dash-search-bar">
        <div className="dash-search-wrap">
          <span className="dash-search-icon">🔍</span>
          <input
            className="dash-search-input"
            type="text"
            placeholder="Search deals…"
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        <select
          className="dash-filter-select"
          value={filter}
          onChange={e => { setFilter(e.target.value as typeof filter); setPage(1); }}
        >
          <option value="all">All Statuses</option>
          <option value="Live">Live</option>
          <option value="Paused">Paused</option>
          <option value="Expired">Expired</option>
        </select>
      </div>

      <div className="dash-table-wrap">
        <table className="dash-data-table">
          <thead>
            <tr>
              <th>Deal Name</th>
              <th className="dash-col-hide-mobile">Category</th>
              <th>Discount</th>
              <th className="dash-col-hide-mobile">Schedule</th>
              <th className="dash-col-hide-mobile">Views</th>
              <th>Redeemed</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr><td colSpan={8} style={{ padding:'32px', textAlign:'center', color:'var(--muted)' }}>Loading deals…</td></tr>
            )}
            {!loading && paginated.length === 0 && (
              <tr><td colSpan={8} style={{ padding:'32px', textAlign:'center', color:'var(--muted)' }}>
                {deals.length === 0 ? 'No deals yet. Create your first deal!' : 'No deals match your search.'}
              </td></tr>
            )}
            {!loading && paginated.map(d => {
              const status = getStatus(d);
              const cat = d.category || vendorCategory;
              const catLabel = cat ? cat.charAt(0).toUpperCase() + cat.slice(1) : '—';
              return (
                <tr key={d.id}>
                  <td className="dash-td-bold">
                    {d.title}
                    {d.coupon_code && <div style={{ fontSize:'0.7rem', color:'var(--muted)', marginTop:2, fontFamily:'monospace' }}>{d.coupon_code}</div>}
                  </td>
                  <td className="dash-col-hide-mobile">
                    <span className="dash-pill dash-pill-teal" style={{ fontSize:'0.72rem' }}>{catLabel}</span>
                  </td>
                  <td>{fmtDiscount(d)}</td>
                  <td className="dash-col-hide-mobile">{fmtSchedule(d)}</td>
                  <td className="dash-col-hide-mobile">{fmt(d.views || 0)}</td>
                  <td>{fmt(d.redemptions || 0)}</td>
                  <td><span className={`dash-deal-status ${STATUS_CLASS[status]}`}>{status}</span></td>
                  <td className="dash-action-cell">
                    <button className="dash-action-btn dash-act-edit" onClick={() => go('new-deal', d)}>Edit</button>
                    {status === 'Live' && (
                      <button className="dash-action-btn dash-act-pause" onClick={() => setModal({ type:'pause', deal:d })}>Pause</button>
                    )}
                    {status === 'Paused' && (
                      <button className="dash-action-btn dash-act-view" onClick={() => setModal({ type:'resume', deal:d })}>Resume</button>
                    )}
                    {status === 'Expired' && (
                      <button className="dash-action-btn dash-act-view" onClick={() => setModal({ type:'duplicate', deal:d })}>Duplicate</button>
                    )}
                    {status !== 'Expired' && (
                      <button className="dash-action-btn dash-act-view" onClick={() => setModal({ type:'duplicate', deal:d })}>Duplicate</button>
                    )}
                    <button className="dash-action-btn dash-act-delete" onClick={() => setModal({ type:'delete', deal:d })}>Delete</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="dash-pagination">
          <button className="dash-page-btn" disabled={page === 1} onClick={() => setPage(p => p - 1)}>← Prev</button>
          {Array.from({ length: totalPages }, (_, i) => i + 1).map(n => (
            <button key={n} className={`dash-page-btn${page === n ? ' active' : ''}`} onClick={() => setPage(n)}>{n}</button>
          ))}
          <button className="dash-page-btn" disabled={page === totalPages} onClick={() => setPage(p => p + 1)}>Next →</button>
        </div>
      )}
    </>
  );
}

// ─── Create Deal — Coupon Engine ────────────────────────────────
type CatKey = string; // kept for CAT_ICONS fallback map
type TmplKey = 'bold' | 'minimal' | 'retro';

const CD_HOURS = [
  {v:null,l:'Always On'},
  {v:0,l:'12:00 AM'},{v:1,l:'1:00 AM'},{v:2,l:'2:00 AM'},{v:3,l:'3:00 AM'},{v:4,l:'4:00 AM'},{v:5,l:'5:00 AM'},
  {v:6,l:'6:00 AM'},{v:7,l:'7:00 AM'},{v:8,l:'8:00 AM'},{v:9,l:'9:00 AM'},{v:10,l:'10:00 AM'},{v:11,l:'11:00 AM'},
  {v:12,l:'12:00 PM'},{v:13,l:'1:00 PM'},{v:14,l:'2:00 PM'},{v:15,l:'3:00 PM'},{v:16,l:'4:00 PM'},{v:17,l:'5:00 PM'},
  {v:18,l:'6:00 PM'},{v:19,l:'7:00 PM'},{v:20,l:'8:00 PM'},{v:21,l:'9:00 PM'},{v:22,l:'10:00 PM'},{v:23,l:'11:00 PM'},
];
const CD_PRESETS = [
  { l:'🌅 Breakfast Rush', s:6,  e:11, hint:'Early Bird combos, free coffee with entrée, loyalty stamps' },
  { l:'☀️ Lunch Special',  s:11, e:15, hint:'$5 lunch deals, office catering discounts, Bring a Friend' },
  { l:'💤 Slow Hours',     s:15, e:17, hint:'Happy hour trigger, 2-for-1 appetizers, dead hour auto-coupon' },
  { l:'🌙 Dinner Service', s:17, e:22, hint:'Reservation incentives, family bundles, weekend specials' },
  { l:'🌃 Late Night',     s:22, e:2,  hint:'Bar specials, late-night combos, last-call deals' },
];

// ─── Real scannable QR code ──────────────────────────────────────
import RealQR from 'react-qr-code';

const APP_BASE = process.env.NEXT_PUBLIC_APP_URL || 'https://pmmyrelaunch.vercel.app';

function CpQR({ code }: { code: string }) {
  const url = `${APP_BASE}/r/${code}`;
  return (
    <div style={{ width:44, height:44, background:'#fff', borderRadius:6, padding:3, flexShrink:0 }}>
      <RealQR value={url} size={38} bgColor="#ffffff" fgColor="#000000" level="H" />
    </div>
  );
}

function CreateDeal({ go, initBizName, initCategory, editingDeal }: {
  go: GoFn;
  initBizName: string;
  initCategory: string;
  editingDeal?: DealRow | null;
}) {
  const mkCode = () => {
    const ini = (initBizName || 'MY').trim().split(/\s+/).map(w => w[0]||'').join('')
      .toUpperCase().replace(/[^A-Z]/g,'').slice(0,2).padEnd(2,'X');
    return `PMMY-${ini}${Math.random().toString(36).substring(2,6).toUpperCase()}`;
  };

  // Reconstruct the discount input string from stored DB values
  const initDiscount = (() => {
    if (!editingDeal) return '';
    const { discount_type: t, discount_value: v } = editingDeal;
    if (t === 'percent')   return `${v}%`;
    if (t === 'fixed')     return `$${v}`;
    if (t === 'bogo')      return 'BOGO';
    if (t === 'free_item') return 'FREE';
    return String(v);
  })();

  const [headline,  setHeadline]  = useState(editingDeal?.title       || '');
  const [cat,       setCat]       = useState<CatKey>('');
  const [subcat,    setSubcat]    = useState('');
  const [categories, setCategories] = useState<DbCategory[]>([]);
  const [catLoading, setCatLoading] = useState(true);
  const [discount,  setDiscount]  = useState(initDiscount);
  const [details,   setDetails]   = useState(editingDeal?.description  || '');
  const [style,     setStyle]     = useState<TmplKey>((editingDeal?.coupon_style as TmplKey) || 'bold');
  const [timeStart, setTimeStart] = useState<number|null>(editingDeal?.time_start_hour ?? null);
  const [timeEnd,   setTimeEnd]   = useState<number|null>(editingDeal?.time_end_hour   ?? null);
  const [expiresAt, setExpiresAt] = useState(editingDeal?.expires_at ? editingDeal.expires_at.split('T')[0] : '');
  const [couponCode,   setCouponCode]   = useState<string>(editingDeal?.coupon_code || mkCode);
  const [regenerating, setRegenerating] = useState(false);
  const [publishing,   setPublishing]   = useState(false);
  const [published,    setPublished]    = useState(false);
  const [toast,            setToast]            = useState('');
  const [downloadingCoupon, setDownloadingCoupon] = useState(false);
  const [aiCopy, setAiCopy] = useState<{
    headline: string; tagline: string; cta: string;
    color_primary: string; color_accent: string; badge_text: string;
  } | null>(null);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 3500); };

  useEffect(() => {
    fetch('/api/categories')
      .then(r => r.json())
      .then(json => {
        const cats: DbCategory[] = json.categories ?? [];
        setCategories(cats);
        const stored = editingDeal?.category || initCategory || '';
        if (stored && cats.length > 0) {
          const parentMatch = cats.find(c => c.slug === stored);
          if (parentMatch) {
            setCat(stored);
          } else {
            let foundParent = '';
            for (const parent of cats) {
              if (parent.subcategories?.find(s => s.slug === stored)) {
                foundParent = parent.slug;
                setSubcat(stored);
                break;
              }
            }
            setCat(foundParent || cats[0].slug);
          }
        } else if (cats.length > 0) {
          setCat(cats[0].slug);
        }
      })
      .catch(() => {})
      .finally(() => setCatLoading(false));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRegenerate = async () => {
    setRegenerating(true);
    setAiCopy(null);
    const dealDesc = [headline, discount, details].filter(Boolean).join(' — ') || 'Special deal';
    try {
      const res = await fetch('/api/ai/coupon-copy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          business_name:    initBizName || 'My Business',
          category:         subcat || cat,
          deal_description: dealDesc,
          style,
        }),
      });
      if (res.ok) setAiCopy(await res.json());
    } catch { /* use raw form values as fallback */ }
    setCouponCode(mkCode());
    setPublished(false);
    setRegenerating(false);
  };

  const parsedDiscount = (() => {
    const t = discount.trim().toUpperCase();
    if (!t || t.includes('BOGO')) return { type: 'bogo' as const, val: 0 };
    if (t.includes('FREE'))       return { type: 'free_item' as const, val: 0 };
    const num = parseFloat(t.replace(/[^0-9.]/g, ''));
    if (t.includes('%'))          return { type: 'percent' as const, val: isNaN(num) ? 0 : num };
    return { type: 'fixed' as const, val: isNaN(num) ? 0 : num };
  })();

  const handlePublish = async (asDraft = false) => {
    if (publishing) return;
    const title = headline.trim() || discount.trim();
    if (!title) { showToast('Enter a deal headline first'); return; }
    setPublishing(true);
    try {
      const payload = {
        title,
        description:     details.trim() || null,
        discount_type:   parsedDiscount.type,
        discount_value:  parsedDiscount.val,
        category:        subcat || cat,
        time_start_hour: timeStart,
        time_end_hour:   timeEnd,
        expires_at:      expiresAt || null,
        is_active:       !asDraft,
        coupon_style:    style,
      };

      const res = editingDeal
        ? await fetch(`/api/deals/${editingDeal.id}`, {
            method:  'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          })
        : await fetch('/api/deals', {
            method:  'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...payload, coupon_code: couponCode, source: 'manual' }),
          });

      const json = await res.json();
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);

      if (json.deal?.coupon_code) setCouponCode(json.deal.coupon_code);
      setPublished(true);
      showToast(editingDeal
        ? (asDraft ? '✓ Draft saved.' : '✓ Deal updated!')
        : (asDraft ? '✓ Saved as draft.' : '✓ Deal is live on PMMY!'));
      setTimeout(() => go('deals'), 1800);
    } catch (err) {
      showToast(`Failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setPublishing(false);
    }
  };

  const handleDownloadQR = async (fmt: 'svg' | 'png') => {
    try {
      const res = await fetch(`/api/qr/${couponCode}?format=${fmt}`);
      if (!res.ok) { showToast(`QR download failed (${res.status})`); return; }
      const blob = await res.blob();
      const a    = document.createElement('a');
      a.href     = URL.createObjectURL(blob);
      a.download = `${couponCode}.${fmt}`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch {
      showToast('QR download failed — check connection');
    }
  };

  const CAT_ICONS: Record<string, string> = { restaurant:'🍽️', retail:'🛍️', service:'🔧', grocery:'🥦' };

  const previewOffer  = aiCopy?.badge_text || discount || headline || 'Great Deal';
  const previewDesc   = aiCopy?.tagline   || details  || headline || '';
  const previewGrad1  = aiCopy?.color_primary ?? '#0F2E56';
  const previewGrad2  = aiCopy?.color_accent  ?? '#1A3F6F';
  const fmtTime       = timeStart != null && timeEnd != null
    ? `${timeStart > 12 ? timeStart - 12 : timeStart || 12}${timeStart < 12 ? 'am' : 'pm'}–${timeEnd > 12 ? timeEnd - 12 : timeEnd || 12}${timeEnd < 12 ? 'am' : 'pm'}`
    : '';

  const handleDownloadCoupon = async () => {
    setDownloadingCoupon(true);
    try {
      const res = await fetch('/api/coupon/render', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          coupon_code:   couponCode,
          business_name: initBizName || 'Your Business',
          offer:         previewOffer,
          tagline:       previewDesc,
          grad1:         previewGrad1,
          grad2:         previewGrad2,
          cat_icon:      CAT_ICONS[cat] ?? '🏪',
          category:      cat,
          time_range:    fmtTime,
          style,
        }),
      });
      if (!res.ok) {
        let detail = '';
        try { const j = await res.json(); detail = j.detail || j.error || ''; } catch { /* ignore */ }
        showToast(`Render failed — ${detail || 'try again'}`);
        console.error('[coupon/render]', res.status, detail);
        return;
      }
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${couponCode}.png`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch {
      showToast('Download failed — check console');
    } finally {
      setDownloadingCoupon(false);
    }
  };

  const INP: React.CSSProperties = { width:'100%', border:'1.5px solid #E2E8F0', borderRadius:8, padding:'9px 12px', fontSize:'0.83rem', color:'#1E293B', background:'#fff', outline:'none', boxSizing:'border-box', fontFamily:'inherit' };
  const LBL: React.CSSProperties = { display:'block', fontSize:'0.78rem', fontWeight:600, color:'#1E293B', marginBottom:6, textTransform:'none', letterSpacing:'normal' };
  const CARD: React.CSSProperties = { background:'#fff', border:'1px solid #E2E8F0', borderRadius:12, padding:20, marginBottom:16 };
  const CARD_TITLE: React.CSSProperties = { fontSize:'0.92rem', fontWeight:700, color:'#1E293B', marginBottom:4 };
  const CARD_SUB: React.CSSProperties = { fontSize:'0.73rem', color:'#64748B', marginBottom:16 };
  const FG: React.CSSProperties = { marginBottom:16 };

  return (
    <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:24, alignItems:'start' }}>
      {toast && <div className="dash-toast" style={{ gridColumn:'1/-1' }}>{toast}</div>}

      {/* ── Left column ── */}
      <div>
        {/* Card 1: AI Coupon Generator */}
        <div style={CARD}>
          <div style={CARD_TITLE}>✨ AI Coupon Generator</div>
          <div style={CARD_SUB}>Fill in your deal details — AI generates the coupon automatically</div>

          <div style={FG}>
            <label style={LBL}>Deal Headline <span style={{ color:'#64748B', fontWeight:400, fontSize:'0.72rem' }}>(what's the offer?)</span></label>
            <input style={INP} type="text" placeholder="$5 Lunch Special — Any Slice + Drink" value={headline} onChange={e => setHeadline(e.target.value)} />
          </div>

          <div style={FG}>
            <label style={LBL}>Category</label>
            {catLoading ? (
              <div style={{ ...INP, color: '#94A3B8' }}>Loading categories…</div>
            ) : (
              <select
                style={{ ...INP, appearance: 'auto' }}
                value={cat}
                onChange={e => { setCat(e.target.value); setSubcat(''); }}
              >
                {categories.map(c => (
                  <option key={c.id} value={c.slug}>{c.name}</option>
                ))}
              </select>
            )}
          </div>

          {(() => {
            const subs = categories.find(c => c.slug === cat)?.subcategories ?? [];
            if (catLoading || subs.length === 0) return null;
            return (
              <div style={FG}>
                <label style={LBL}>Subcategory <span style={{ color: '#94A3B8', fontWeight: 400, fontSize: '0.72rem' }}>(optional)</span></label>
                <select
                  style={{ ...INP, appearance: 'auto' }}
                  value={subcat}
                  onChange={e => setSubcat(e.target.value)}
                >
                  <option value="">— Any subcategory —</option>
                  {subs.map(s => (
                    <option key={s.id} value={s.slug}>{s.name}</option>
                  ))}
                </select>
              </div>
            );
          })()}

          <div style={FG}>
            <label style={LBL}>Discount Amount <span style={{ color:'#64748B', fontWeight:400, fontSize:'0.72rem' }}>(e.g. 20%, $5, BOGO)</span></label>
            <input style={INP} type="text" placeholder="$5 OFF" value={discount} onChange={e => setDiscount(e.target.value)} />
          </div>

          <div style={FG}>
            <label style={LBL}>Additional Details <span style={{ color:'#64748B', fontWeight:400, fontSize:'0.72rem' }}>(optional)</span></label>
            <textarea style={{ ...INP, resize:'vertical', minHeight:80, lineHeight:1.5 }} placeholder="E.g. Valid Mon–Fri only. Dine-in only. Excludes drinks over $8." value={details} onChange={e => setDetails(e.target.value)} />
          </div>

          <div>
            <label style={LBL}>Coupon Style</label>
            <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
              {(['bold','minimal','retro'] as TmplKey[]).map(s => (
                <div key={s}
                  style={{ padding:'6px 14px', borderRadius:20, fontSize:'0.75rem', fontWeight:600, cursor:'pointer', transition:'all 0.15s',
                    border: style === s ? '1.5px solid #0D9488' : '1.5px solid #E2E8F0',
                    background: style === s ? 'rgba(13,148,136,0.08)' : '#fff',
                    color: style === s ? '#0D9488' : '#64748B',
                  }}
                  onClick={() => setStyle(s)}
                >
                  {s === 'bold' ? 'Bold' : s === 'minimal' ? 'Minimal' : 'Retro'}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Card 2: Time-of-Day Schedule */}
        <div style={CARD}>
          <div style={CARD_TITLE}>⏰ Time-of-Day Schedule</div>
          <div style={CARD_SUB}>Set when this deal auto-activates</div>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
            <div>
              <label style={LBL}>Start Time</label>
              <select style={{ ...INP, appearance:'auto' }} value={timeStart ?? ''} onChange={e => setTimeStart(e.target.value === '' ? null : Number(e.target.value))}>
                {CD_HOURS.map(h => <option key={String(h.v)} value={h.v ?? ''}>{h.l}</option>)}
              </select>
            </div>
            <div>
              <label style={LBL}>End Time</label>
              <select style={{ ...INP, appearance:'auto' }} value={timeEnd ?? ''} onChange={e => setTimeEnd(e.target.value === '' ? null : Number(e.target.value))}>
                {CD_HOURS.map(h => <option key={String(h.v)} value={h.v ?? ''}>{h.l}</option>)}
              </select>
            </div>
          </div>
          <div style={{ marginTop:12, display:'flex', gap:8, flexWrap:'wrap' }}>
            {CD_PRESETS.map(p => {
              const active = timeStart === p.s && timeEnd === p.e;
              return (
                <span key={p.l}
                  style={{ padding:'4px 12px', borderRadius:20, fontSize:'0.68rem', fontWeight:600, cursor:'pointer',
                    background: active ? 'rgba(13,148,136,0.15)' : 'rgba(5,15,30,0.07)',
                    color: active ? '#0D9488' : '#1E293B',
                    border: `1.5px solid ${active ? '#0D9488' : 'transparent'}`,
                    transition: 'all 0.15s',
                  }}
                  onClick={() => {
                    setTimeStart(p.s);
                    setTimeEnd(p.e);
                    setDetails(p.hint);
                  }}
                >{p.l}</span>
              );
            })}
          </div>
          {CD_PRESETS.find(p => p.s === timeStart && p.e === timeEnd) && (
            <div style={{ marginTop:8, fontSize:'0.71rem', color:'#64748B', lineHeight:1.5, padding:'6px 10px', background:'rgba(13,148,136,0.06)', borderRadius:8, borderLeft:'3px solid #0D9488' }}>
              💡 {CD_PRESETS.find(p => p.s === timeStart && p.e === timeEnd)!.hint}
            </div>
          )}
        </div>

        {/* Card 3: Expiry Date */}
        <div style={CARD}>
          <div style={CARD_TITLE}>📅 Expiry Date</div>
          <div style={CARD_SUB}>Leave blank for no expiry</div>
          <div style={{ display:'grid', gridTemplateColumns:'1fr auto', gap:8, alignItems:'end' }}>
            <div>
              <label style={LBL}>Deal Expires On</label>
              <input
                style={{ ...INP, colorScheme:'light' }}
                type="date"
                min={new Date().toISOString().split('T')[0]}
                value={expiresAt}
                onChange={e => setExpiresAt(e.target.value)}
              />
            </div>
            {expiresAt && (
              <button
                onClick={() => setExpiresAt('')}
                style={{ padding:'9px 12px', borderRadius:8, border:'1.5px solid #E2E8F0', background:'#fff', color:'#64748B', fontSize:'0.78rem', cursor:'pointer', whiteSpace:'nowrap' }}
              >Clear</button>
            )}
          </div>
          {expiresAt && (
            <div style={{ marginTop:8, fontSize:'0.72rem', color:'#0D9488' }}>
              ✓ Expires {new Date(expiresAt + 'T23:59:59').toLocaleDateString('en-US', { weekday:'short', month:'short', day:'numeric', year:'numeric' })}
            </div>
          )}
        </div>
      </div>

      {/* ── Right column: dark navy preview card ── */}
      <div>
        <div style={{ background:'#0A2342', borderRadius:14, padding:20, border:'1px solid rgba(255,255,255,0.08)', position:'sticky', top:24 }}>

          {/* Live Preview label */}
          <div style={{ display:'flex', alignItems:'center', gap:6, fontSize:'0.7rem', fontWeight:700, color:'#14B8A6', textTransform:'uppercase', letterSpacing:'1.5px', marginBottom:14 }}>
            ⚡ Live Preview
            {aiCopy && <span style={{ fontSize:'0.6rem', background:'rgba(13,148,136,0.25)', color:'#14B8A6', border:'1px solid rgba(13,148,136,0.4)', borderRadius:20, padding:'1px 7px', textTransform:'none', letterSpacing:'normal', fontWeight:700 }}>✨ AI</span>}
            <span style={{ flex:1, height:1, background:'rgba(255,255,255,0.1)', display:'block' }} />
          </div>

          {regenerating ? (
            <div style={{ display:'flex', flexDirection:'column', alignItems:'center', padding:'40px 0', color:'rgba(255,255,255,0.6)', fontSize:'0.85rem', gap:12 }}>
              <div style={{ width:32, height:32, border:'3px solid rgba(13,148,136,0.2)', borderTopColor:'#0D9488', borderRadius:'50%', animation:'cdeal-spin 0.8s linear infinite' }} />
              Generating your coupon…
            </div>
          ) : (
            <>
              {/* ── Coupon card preview — 3 distinct templates ── */}

              {/* BOLD template */}
              {style === 'bold' && (
                <div style={{ background:`linear-gradient(135deg,${previewGrad1},${previewGrad2})`, borderRadius:12, padding:20, position:'relative', overflow:'hidden', border:'2px dashed rgba(13,148,136,0.4)', marginBottom:14 }}>
                  <div style={{ position:'absolute', top:-40, right:-40, width:160, height:160, background:'radial-gradient(circle,rgba(13,148,136,0.2),transparent 70%)', borderRadius:'50%', pointerEvents:'none' }} />
                  <div style={{ fontSize:'0.65rem', fontWeight:700, color:'#14B8A6', textTransform:'uppercase', letterSpacing:'1px' }}>
                    {CAT_ICONS[cat] ?? '🏪'}  {cat.charAt(0).toUpperCase()+cat.slice(1)}  ·  {initBizName||'Your Business'}
                  </div>
                  <div style={{ fontSize:'1.2rem', fontWeight:800, color:'#fff', margin:'4px 0' }}>{initBizName||'Your Business'}</div>
                  <div style={{ fontSize:'2rem', fontWeight:800, color:'#F59E0B', letterSpacing:'-1px', lineHeight:1 }}>{previewOffer}</div>
                  {previewDesc && <div style={{ fontSize:'0.8rem', color:'rgba(255,255,255,0.6)', margin:'6px 0' }}>{previewDesc.slice(0,80)}{previewDesc.length>80?'…':''}</div>}
                  <div style={{ display:'inline-block', padding:'5px 12px', background:'rgba(245,158,11,0.15)', border:'1px dashed #F59E0B', borderRadius:6, fontFamily:'monospace', fontSize:'0.78rem', color:'#F59E0B', fontWeight:600, letterSpacing:2, marginTop:8 }}>
                    {couponCode}
                  </div>
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginTop:10 }}>
                    <div style={{ fontSize:'0.68rem', color:'rgba(255,255,255,0.4)' }}>{fmtTime || 'No schedule set'}</div>
                    <CpQR code={couponCode} />
                  </div>
                </div>
              )}

              {/* MINIMAL template */}
              {style === 'minimal' && (
                <div style={{ background:'#FFFFFF', borderRadius:12, padding:20, position:'relative', border:'1.5px solid #E2E8F0', marginBottom:14 }}>
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:12 }}>
                    <div>
                      <div style={{ fontSize:'0.62rem', fontWeight:600, color:'#94A3B8', textTransform:'uppercase', letterSpacing:'1.2px', marginBottom:2 }}>
                        {CAT_ICONS[cat] ?? '🏪'}  {cat.charAt(0).toUpperCase()+cat.slice(1)}
                      </div>
                      <div style={{ fontSize:'0.85rem', fontWeight:700, color:'#1E293B' }}>{initBizName||'Your Business'}</div>
                    </div>
                    <div style={{ background:'#F1F5F9', borderRadius:8, padding:'3px 8px', fontSize:'0.6rem', fontWeight:700, color:'#64748B', textTransform:'uppercase', letterSpacing:'0.8px' }}>PMMY</div>
                  </div>
                  <div style={{ borderTop:'1px solid #F1F5F9', margin:'0 -20px', marginBottom:14 }} />
                  <div style={{ fontSize:'1.7rem', fontWeight:800, color:'#0D9488', lineHeight:1, marginBottom:6 }}>{previewOffer}</div>
                  {previewDesc && <div style={{ fontSize:'0.75rem', color:'#64748B', marginBottom:12, lineHeight:1.5 }}>{previewDesc.slice(0,80)}{previewDesc.length>80?'…':''}</div>}
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                    <div>
                      <div style={{ fontFamily:'monospace', fontSize:'0.78rem', fontWeight:700, color:'#1E293B', background:'#F8FAFC', border:'1px solid #E2E8F0', borderRadius:6, padding:'4px 10px', letterSpacing:1.5 }}>{couponCode}</div>
                      {fmtTime && <div style={{ fontSize:'0.6rem', color:'#94A3B8', marginTop:5 }}>⏰ {fmtTime}</div>}
                    </div>
                    <div style={{ border:'1px solid #E2E8F0', borderRadius:8, padding:2 }}>
                      <CpQR code={couponCode} />
                    </div>
                  </div>
                </div>
              )}

              {/* RETRO / PLAYFUL template */}
              {style === 'retro' && (
                <div style={{ background:'linear-gradient(135deg,#FF6B35,#F7931E)', borderRadius:12, padding:20, position:'relative', overflow:'hidden', border:'3px dashed rgba(255,255,255,0.6)', marginBottom:14 }}>
                  {/* Starburst accent */}
                  <div style={{ position:'absolute', top:-30, left:-30, width:100, height:100, background:'rgba(255,255,255,0.15)', borderRadius:'50%', pointerEvents:'none' }} />
                  <div style={{ position:'absolute', bottom:-20, right:-20, width:80, height:80, background:'rgba(255,255,255,0.1)', borderRadius:'50%', pointerEvents:'none' }} />
                  {/* Badge */}
                  <div style={{ display:'inline-block', background:'#fff', borderRadius:20, padding:'2px 10px', fontSize:'0.6rem', fontWeight:800, color:'#FF6B35', textTransform:'uppercase', letterSpacing:'1px', marginBottom:8 }}>
                    {CAT_ICONS[cat] ?? '🏪'}  {cat.charAt(0).toUpperCase()+cat.slice(1)}  ✦  {initBizName||'Your Business'}
                  </div>
                  <div style={{ fontSize:'2.2rem', fontWeight:900, color:'#fff', textShadow:'2px 2px 0 rgba(0,0,0,0.15)', lineHeight:1, marginBottom:6 }}>{previewOffer}</div>
                  {previewDesc && <div style={{ fontSize:'0.78rem', color:'rgba(255,255,255,0.85)', marginBottom:10, fontWeight:500 }}>{previewDesc.slice(0,70)}{previewDesc.length>70?'…':''}</div>}
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-end' }}>
                    <div>
                      <div style={{ display:'inline-block', padding:'5px 12px', background:'rgba(255,255,255,0.9)', borderRadius:6, fontFamily:'monospace', fontSize:'0.78rem', color:'#FF6B35', fontWeight:800, letterSpacing:2 }}>
                        {couponCode}
                      </div>
                      {fmtTime && <div style={{ fontSize:'0.6rem', color:'rgba(255,255,255,0.8)', marginTop:5, fontWeight:600 }}>⏰ {fmtTime}</div>}
                    </div>
                    <div style={{ width:44, height:44, background:'#fff', borderRadius:6, padding:3, flexShrink:0 }}>
                      <CpQR code={couponCode} />
                    </div>
                  </div>
                </div>
              )}

              {/* Generated code + QR download */}
              <div style={{ marginBottom:14 }}>
                <div style={{ fontSize:'0.72rem', color:'rgba(255,255,255,0.4)', marginBottom:8 }}>
                  {editingDeal ? 'Coupon code (fixed):' : 'Generated code:'}
                </div>
                <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                  <div style={{ flex:1, fontFamily:'monospace', fontSize:'0.85rem', color:'#14B8A6', background:'rgba(13,148,136,0.1)', padding:'8px 12px', borderRadius:8, letterSpacing:2, opacity: editingDeal ? 0.7 : 1 }}>{couponCode}</div>
                  <button title="Download SVG" onClick={() => handleDownloadQR('svg')}
                    style={{ padding:'6px 10px', borderRadius:7, background:'rgba(255,255,255,0.08)', border:'1px solid rgba(255,255,255,0.15)', color:'rgba(255,255,255,0.6)', fontSize:'0.7rem', fontWeight:600, cursor:'pointer', whiteSpace:'nowrap' }}>SVG</button>
                  <button title="Download PNG" onClick={() => handleDownloadQR('png')}
                    style={{ padding:'6px 10px', borderRadius:7, background:'rgba(255,255,255,0.08)', border:'1px solid rgba(255,255,255,0.15)', color:'rgba(255,255,255,0.6)', fontSize:'0.7rem', fontWeight:600, cursor:'pointer', whiteSpace:'nowrap' }}>PNG</button>
                </div>
                <div style={{ fontSize:'0.65rem', color:'rgba(255,255,255,0.25)', marginTop:6, fontFamily:'monospace' }}>
                  pmmy.com/r/{couponCode}
                </div>
              </div>

              {/* Download coupon card as PNG */}
              <button
                onClick={handleDownloadCoupon}
                disabled={downloadingCoupon}
                style={{ width:'100%', padding:'8px 0', borderRadius:8, fontSize:'0.8rem', fontWeight:600, cursor: downloadingCoupon ? 'not-allowed' : 'pointer', border:'1px solid rgba(255,255,255,0.2)', background:'rgba(255,255,255,0.07)', color:'rgba(255,255,255,0.75)', marginBottom:10, opacity: downloadingCoupon ? 0.6 : 1 }}
              >
                {downloadingCoupon ? '⏳ Rendering…' : '📥 Download Coupon Card PNG'}
              </button>

              {/* Trust line */}
              <div style={{ fontSize:'0.72rem', color:'rgba(255,255,255,0.35)', marginBottom:10 }}>✓ Unique QR code  ·  ✓ One-time use  ·  ✓ Time-locked</div>

              {/* Regenerate (new deal only) + Save Draft */}
              <div style={{ display:'flex', gap:8, marginBottom:8 }}>
                {!editingDeal && (
                  <button style={{ flex:1, padding:10, borderRadius:8, fontSize:'0.83rem', fontWeight:700, cursor:'pointer', border:'1px solid rgba(255,255,255,0.15)', background:'rgba(255,255,255,0.08)', color:'rgba(255,255,255,0.7)' }}
                    onClick={handleRegenerate}>{aiCopy ? '✨ Regenerate AI' : '⚡ Regenerate'}</button>
                )}
                <button style={{ flex: editingDeal ? undefined : 1, padding:10, borderRadius:8, fontSize:'0.83rem', fontWeight:700, cursor:'pointer', border:'1px solid rgba(255,255,255,0.15)', background:'rgba(255,255,255,0.08)', color:'rgba(255,255,255,0.7)', opacity: publishing ? 0.6 : 1, width: editingDeal ? '100%' : undefined }}
                  onClick={() => handlePublish(true)} disabled={publishing}>💾 {editingDeal ? 'Save as Draft' : 'Save Draft'}</button>
              </div>

              {/* Publish / Update Deal */}
              <button
                style={{ width:'100%', background: published ? '#10B981' : '#0D9488', color:'#fff', border:'none', borderRadius:8, padding:12, fontSize:'0.88rem', fontWeight:700, cursor: publishing||published ? 'not-allowed' : 'pointer', opacity: publishing ? 0.7 : 1 }}
                onClick={() => handlePublish(false)}
                disabled={publishing || published}
              >
                {publishing
                  ? '⏳ Saving…'
                  : published
                    ? (editingDeal ? '✓ Updated!' : '✓ Published!')
                    : (editingDeal ? '✏️ Update Deal' : '🚀 Publish Deal')}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Analytics ──────────────────────────────────────────────────
interface AnalyticsData {
  kpis:     { totalViews:number; totalRedemptions:number; totalDeals:number; activeDeals:number; periodRedemptions:number };
  traffic:  { labels:string[]; byDay:number[] };
  byHour:   number[];
  byMethod: { qr:number; link:number };
  topDeals: { id:string; title:string; views:number; redemptions:number; ctr:string; isActive:boolean }[];
}

function Analytics() {
  const [range,    setRange]   = useState('30d');
  const [data,     setData]    = useState<AnalyticsData | null>(null);
  const [loading,  setLoading] = useState(true);

  const ranges = [{ id:'7d', label:'7 Days' },{ id:'30d', label:'30 Days' },{ id:'90d', label:'90 Days' },{ id:'all', label:'All Time' }];

  useEffect(() => {
    setLoading(true);
    fetch(`/api/vendor/analytics?range=${range}`)
      .then(r => r.json())
      .then(d => { setData(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, [range]);

  const d = data;
  const maxDay   = d ? Math.max(...d.traffic.byDay, 1) : 1;
  const maxHour  = d ? Math.max(...d.byHour, 1) : 1;
  const rateStr  = d && d.kpis.totalViews > 0
    ? ((d.kpis.totalRedemptions / d.kpis.totalViews) * 100).toFixed(1) + '%'
    : '—';

  // Sparse day labels: show ~7 across the range
  const dayLabels = d ? d.traffic.labels.filter((_, i) => i % Math.ceil(d.traffic.labels.length / 7) === 0) : [];
  const hourLabels = ['12a','3a','6a','9a','12p','3p','6p','9p'];

  return (
    <>
      <div style={{ display:'flex', gap:'8px', marginBottom:'20px' }}>
        {ranges.map(r => (
          <button key={r.id} className={`dash-topbar-btn ${range === r.id ? 'dash-btn-teal' : 'dash-btn-ghost'}`} onClick={() => setRange(r.id)}>{r.label}</button>
        ))}
      </div>

      {loading ? (
        <div style={{ color:'var(--muted)', fontFamily:'monospace', fontSize:'0.82rem', padding:'32px 0', textAlign:'center' }}>Loading analytics…</div>
      ) : !d ? (
        <div style={{ color:'var(--muted)', fontSize:'0.82rem', padding:'32px 0', textAlign:'center' }}>No data available.</div>
      ) : (
        <>
          <div className="dash-metric-row">
            {[
              [d.kpis.totalViews.toLocaleString(),       'Total Views',          ''],
              [d.kpis.periodRedemptions.toLocaleString(), 'Redeemed (Period)',    ''],
              [rateStr,                                   'Redemption Rate',      ''],
              [d.kpis.activeDeals.toLocaleString(),       'Active Deals',         ''],
              [`${d.byMethod.qr} QR / ${d.byMethod.link} Link`, 'Traffic Source', ''],
            ].map(([v,l]) => (
              <div key={String(l)} className="dash-metric-mini">
                <div className="dash-metric-val">{v}</div>
                <div className="dash-metric-label">{l}</div>
              </div>
            ))}
          </div>

          <div className="dash-card dash-mb">
            <div className="dash-card-header">
              <div>
                <div className="dash-card-title">📈 Redemptions Over Time</div>
                <div className="dash-card-sub">Daily breakdown — {range}</div>
              </div>
            </div>
            <div className="dash-big-chart">
              {d.traffic.byDay.map((v, i) => (
                <div key={i} className="dash-big-bar"
                  style={{ height:`${Math.max((v / maxDay) * 100, 2)}%`, background:'var(--teal)', opacity: v < maxDay * 0.5 ? 0.55 : 1 }}
                  title={`${d.traffic.labels[i]}: ${v}`}
                />
              ))}
            </div>
            <div className="dash-big-bar-labels">
              {dayLabels.map(l => <div key={l} className="dash-big-bar-label">{l}</div>)}
            </div>
          </div>

          <div className="dash-two-col">
            <div className="dash-card">
              <div className="dash-card-title" style={{ marginBottom:'4px' }}>🏆 Top Deals by Performance</div>
              <div className="dash-card-sub">Ranked by redemptions</div>
              <table className="dash-data-table" style={{ marginTop:'8px' }}>
                <thead><tr><th>Deal</th><th>Views</th><th>Redeemed</th><th>Rate</th></tr></thead>
                <tbody>
                  {d.topDeals.length === 0 ? (
                    <tr><td colSpan={4} style={{ color:'var(--muted)', fontStyle:'italic' }}>No deals yet.</td></tr>
                  ) : d.topDeals.map(deal => (
                    <tr key={deal.id}>
                      <td className="dash-td-bold">{deal.title}</td>
                      <td>{deal.views.toLocaleString()}</td>
                      <td>{deal.redemptions.toLocaleString()}</td>
                      <td><span className="dash-stat-delta dash-delta-up">{deal.ctr}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="dash-card">
              <div className="dash-card-title" style={{ marginBottom:'4px' }}>⏱ Redemptions by Hour</div>
              <div className="dash-card-sub">All-time peak times</div>
              <div className="dash-bar-chart" style={{ height:'80px', marginTop:'12px' }}>
                {d.byHour.map((v, i) => (
                  <div key={i} className={`dash-bar${v > maxHour * 0.6 ? ' hi' : ''}`}
                    style={{ height:`${Math.max((v / maxHour) * 100, 2)}%` }}
                    title={`${i}:00 — ${v} redemptions`}
                  />
                ))}
              </div>
              <div className="dash-bar-labels">
                {hourLabels.map(l => <div key={l} className="dash-bar-label">{l}</div>)}
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}

// ─── Integrations ───────────────────────────────────────────────
function Integrations({ plan, etsyConnected, shopifyConnected, shopifyShopName }: {
  plan: Plan; etsyConnected: boolean; shopifyConnected: boolean; shopifyShopName: string;
}) {
  const [portalLoading,    setPortalLoading]    = useState(false);
  const [etsySyncLoading,  setEtsySyncLoading]  = useState(false);
  const [etsySynced,       setEtsySynced]       = useState(false);
  const [shopifyInput,     setShopifyInput]     = useState('');
  const [shopifySyncLoad,  setShopifySyncLoad]  = useState(false);
  const [shopifySynced,    setShopifySynced]    = useState(false);
  const [shopifyError,     setShopifyError]     = useState('');
  const [shopifySyncMsg,   setShopifySyncMsg]   = useState('');

  const openPortal = async () => {
    setPortalLoading(true);
    try {
      const res  = await fetch('/api/stripe/portal', { method: 'POST' });
      const data = await res.json();
      if (data.url) window.location.href = data.url;
    } finally { setPortalLoading(false); }
  };

  const syncEtsy = async () => {
    setEtsySyncLoading(true);
    try {
      const res = await fetch('/api/etsy/sync', { method: 'POST' });
      if (res.ok) setEtsySynced(true);
    } finally { setEtsySyncLoading(false); }
  };

  const connectShopify = () => {
    const domain = shopifyInput.trim();
    if (!domain) { setShopifyError('Enter your Shopify store URL'); return; }
    setShopifyError('');
    window.location.href = `/api/shopify/connect?shop=${encodeURIComponent(domain)}`;
  };

  const syncShopify = async () => {
    setShopifySyncLoad(true);
    setShopifySyncMsg('');
    try {
      const res  = await fetch('/api/shopify/sync', { method: 'POST' });
      const data = await res.json();
      if (data.errors?.length) {
        setShopifySyncMsg(`Error: ${data.errors[0]}`);
      } else if (data.products_found === 0) {
        setShopifySyncMsg('No products found in your Shopify store.');
      } else {
        setShopifySynced(true);
        setShopifySyncMsg(`Synced ${data.products_synced} products, ${data.discounts_synced} discounts.`);
      }
    } catch {
      setShopifySyncMsg('Network error — check your connection.');
    } finally { setShopifySyncLoad(false); }
  };

  const disconnectShopify = async () => {
    if (!confirm('Disconnect Shopify? This will remove the stored token and cached products.')) return;
    await fetch('/api/shopify/disconnect', { method: 'POST' });
    window.location.reload();
  };

  const planLabel = plan === 'premium' ? 'Premium ($20/mo)' : plan === 'basic' ? 'Basic ($10/mo)' : 'Free';

  return (
    <div className="dash-int-grid">
      {/* Etsy */}
      <div className="dash-int-card">
        <div className="dash-int-header">
          <div className="dash-int-logo dash-int-logo-etsy">🛍️</div>
          <div>
            <div className="dash-int-title">Etsy</div>
            <div className={etsyConnected ? 'dash-int-connected' : 'dash-int-disconnected'}>
              {etsyConnected ? '● Connected' : '○ Not Connected'}
            </div>
          </div>
        </div>
        <div className="dash-int-details">PMMY surfaces your featured Etsy listings as deals and generates clearance coupons for low-sales items.</div>
        {etsyConnected ? (
          <button className="dash-int-btn dash-int-btn-manage" onClick={syncEtsy} disabled={etsySyncLoading}>
            {etsySyncLoading ? 'Syncing…' : etsySynced ? '✓ Synced' : '🔄 Sync Listings'}
          </button>
        ) : (
          <button className="dash-int-btn dash-int-btn-connect" onClick={() => window.location.href = '/api/etsy/connect'}>
            🔗 Connect Etsy
          </button>
        )}
      </div>

      {/* Shopify — Basic+ */}
      <div className={`dash-int-card${plan === 'free' ? ' dash-int-card-locked' : ''}`}>
        <div className="dash-int-header">
          <div className="dash-int-logo dash-int-logo-shopify">🛒</div>
          <div>
            <div className="dash-int-title">Shopify {plan === 'free' && <span className="dash-int-plan-badge">Basic+</span>}</div>
            <div className={shopifyConnected ? 'dash-int-connected' : 'dash-int-disconnected'}>
              {shopifyConnected ? `● ${shopifyShopName || 'Connected'}` : '○ Not Connected'}
            </div>
          </div>
        </div>
        <div className="dash-int-details">Connect your Shopify store to pull product listings and active discount codes into PMMY.</div>
        {plan === 'free' ? (
          <button className="dash-int-btn dash-int-btn-upgrade" onClick={() => window.location.href = '/vendors/dashboard?page=billing'}>
            🔒 Upgrade to Basic
          </button>
        ) : shopifyConnected ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <button className="dash-int-btn dash-int-btn-manage" onClick={syncShopify} disabled={shopifySyncLoad}>
              {shopifySyncLoad ? 'Syncing…' : shopifySynced ? '✓ Synced' : '🔄 Sync Products & Discounts'}
            </button>
            <button className="dash-int-btn" style={{ background: 'none', border: '1px solid var(--border)', color: 'var(--muted)', fontSize: '0.72rem' }} onClick={disconnectShopify}>
              Disconnect
            </button>
            {shopifySyncMsg && (
              <div style={{ fontSize: '0.72rem', color: shopifySyncMsg.startsWith('Error') ? '#EF4444' : 'var(--teal)', lineHeight: 1.4 }}>
                {shopifySyncMsg}
              </div>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <input
              className="dash-int-input"
              type="text"
              placeholder="your-store.myshopify.com"
              value={shopifyInput}
              onChange={e => { setShopifyInput(e.target.value); setShopifyError(''); }}
              onKeyDown={e => e.key === 'Enter' && connectShopify()}
            />
            {shopifyError && <div style={{ fontSize: '0.72rem', color: '#EF4444' }}>{shopifyError}</div>}
            <button className="dash-int-btn dash-int-btn-connect" onClick={connectShopify}>
              🔗 Connect Shopify
            </button>
          </div>
        )}
      </div>

      {/* Stripe Billing */}
      <div className="dash-int-card">
        <div className="dash-int-header">
          <div className="dash-int-logo dash-int-logo-stripe">💳</div>
          <div>
            <div className="dash-int-title">Stripe Billing</div>
            <div className={plan !== 'free' ? 'dash-int-connected' : 'dash-int-disconnected'}>
              {plan !== 'free' ? `● Active — ${planLabel}` : '○ Free Plan'}
            </div>
          </div>
        </div>
        <div className="dash-sync-row"><span className="dash-sync-label">Current Plan</span><span className="dash-sync-val">{planLabel}</span></div>
        <div className="dash-int-details">Manage your subscription, update payment method, or download past invoices.</div>
        {plan !== 'free' ? (
          <button className="dash-int-btn dash-int-btn-manage" onClick={openPortal} disabled={portalLoading}>
            {portalLoading ? 'Opening…' : '📄 Open Billing Portal'}
          </button>
        ) : (
          <button className="dash-int-btn dash-int-btn-connect" onClick={() => window.location.href = '/vendors/dashboard?page=billing'}>
            ↑ Upgrade Plan
          </button>
        )}
      </div>

      {/* Push Notifications — Premium only */}
      <div className={`dash-int-card${plan !== 'premium' ? ' dash-int-card-locked' : ''}`}>
        <div className="dash-int-header">
          <div className="dash-int-logo dash-int-logo-push">🔔</div>
          <div>
            <div className="dash-int-title">Push Notifications {plan !== 'premium' && <span className="dash-int-plan-badge dash-int-plan-badge-premium">Premium</span>}</div>
            <div className={plan === 'premium' ? 'dash-int-connected' : 'dash-int-disconnected'}>
              {plan === 'premium' ? '● Available' : '○ Locked'}
            </div>
          </div>
        </div>
        <div className="dash-int-details">When a time-of-day deal activates, PMMY sends a push notification to nearby users in your area.</div>
        {plan !== 'premium' ? (
          <button className="dash-int-btn dash-int-btn-upgrade" onClick={() => window.location.href = '/vendors/dashboard?page=billing'}>
            🔒 Upgrade to Premium
          </button>
        ) : (
          <button className="dash-int-btn dash-int-btn-manage" disabled>⚙️ Coming Soon</button>
        )}
      </div>
    </div>
  );
}

// ─── Listings ───────────────────────────────────────────────────
interface ShopifyProduct {
  id: string; shopify_product_id: number; title: string;
  product_type: string | null; status: string; image_url: string | null;
  price_min: number | null; price_max: number | null;
  variants_count: number; tags: string[] | null; synced_at: string;
}
interface ShopifyDiscount {
  id: string; discount_code: string; value_type: string | null;
  value: number | null; usage_count: number; usage_limit: number | null;
  starts_at: string | null; ends_at: string | null; synced_at: string;
}

function Listings({ shopifyShopName }: { shopifyShopName: string }) {
  const [products,  setProducts]  = useState<ShopifyProduct[]>([]);
  const [discounts, setDiscounts] = useState<ShopifyDiscount[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [syncing,   setSyncing]   = useState(false);
  const [syncMsg,   setSyncMsg]   = useState('');
  const [tab,       setTab]       = useState<'products' | 'discounts'>('products');

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/shopify/sync');
      if (res.ok) {
        const data = await res.json();
        setProducts(data.products  ?? []);
        setDiscounts(data.discounts ?? []);
      }
    } catch { /* silent */ }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const sync = async () => {
    setSyncing(true); setSyncMsg('');
    try {
      const res  = await fetch('/api/shopify/sync', { method: 'POST' });
      const data = await res.json();
      if (data.errors?.length) {
        setSyncMsg(`Error: ${data.errors[0]}`);
      } else {
        setSyncMsg(`Synced ${data.products_synced} products · ${data.discounts_synced} discounts`);
        await load();
      }
    } catch { setSyncMsg('Network error'); }
    finally { setSyncing(false); }
  };

  const fmtPrice = (min: number | null, max: number | null) => {
    if (min == null) return '—';
    return min === max || max == null ? `$${min.toFixed(2)}` : `$${min.toFixed(2)} – $${max.toFixed(2)}`;
  };

  const fmtDiscount = (d: ShopifyDiscount) => {
    if (!d.value) return '—';
    return d.value_type === 'percentage' ? `${d.value}% OFF` : `$${d.value} OFF`;
  };

  const fmtDate = (s: string | null) =>
    s ? new Date(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';

  return (
    <div className="dash-listings">
      {/* Header */}
      <div className="dash-card" style={{ marginBottom: 20 }}>
        <div className="dash-card-header">
          <div>
            <div className="dash-card-title">🛒 {shopifyShopName || 'Shopify'} Listings</div>
            <div className="dash-card-sub">{products.length} products · {discounts.length} discount codes synced</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {syncMsg && <span style={{ fontSize: '0.78rem', color: syncMsg.startsWith('Error') ? '#EF4444' : 'var(--teal)' }}>{syncMsg}</span>}
            <button className="dash-topbar-btn dash-btn-teal" onClick={sync} disabled={syncing}>
              {syncing ? '⟳ Syncing…' : '🔄 Sync Now'}
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="dash-tab-row">
        <button className={`dash-tab${tab === 'products' ? ' active' : ''}`} onClick={() => setTab('products')}>
          Products ({products.length})
        </button>
        <button className={`dash-tab${tab === 'discounts' ? ' active' : ''}`} onClick={() => setTab('discounts')}>
          Discounts ({discounts.length})
        </button>
      </div>

      {/* Products table */}
      {tab === 'products' && (
        <div className="dash-card" style={{ marginTop: 0, borderTopLeftRadius: 0, borderTopRightRadius: 0 }}>
          {loading ? (
            <div className="dash-skeleton" style={{ height: 120, borderRadius: 6 }} />
          ) : products.length === 0 ? (
            <div className="dash-empty">
              <div className="dash-empty-icon">🛍️</div>
              <div>No products synced yet.</div>
              <button className="dash-topbar-btn dash-btn-teal" style={{ marginTop: 12 }} onClick={sync}>Sync Now</button>
            </div>
          ) : (
            <div className="dash-table-wrap">
              <table className="dash-data-table">
                <thead>
                  <tr>
                    <th>Image</th>
                    <th>Product</th>
                    <th>Type</th>
                    <th>Price</th>
                    <th>Variants</th>
                    <th>Status</th>
                    <th>Synced</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map(p => (
                    <tr key={p.id}>
                      <td>
                        {p.image_url
                          ? <img src={p.image_url} alt={p.title} style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--border)' }} />
                          : <div style={{ width: 40, height: 40, borderRadius: 6, background: 'var(--off)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem' }}>🛍️</div>
                        }
                      </td>
                      <td><strong style={{ color: 'var(--navy)' }}>{p.title}</strong></td>
                      <td style={{ color: 'var(--muted)', fontSize: '0.8rem' }}>{p.product_type || '—'}</td>
                      <td style={{ fontFamily: 'var(--font-dm-mono, monospace)', fontSize: '0.82rem' }}>{fmtPrice(p.price_min, p.price_max)}</td>
                      <td style={{ fontFamily: 'var(--font-dm-mono, monospace)', fontSize: '0.82rem', textAlign: 'center' }}>{p.variants_count}</td>
                      <td>
                        <span className={`dash-status-${p.status === 'active' ? 'live' : 'paused'}`}>
                          {p.status === 'active' ? '● Active' : '○ ' + p.status}
                        </span>
                      </td>
                      <td style={{ color: 'var(--muted)', fontSize: '0.75rem' }}>{fmtDate(p.synced_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Discounts table */}
      {tab === 'discounts' && (
        <div className="dash-card" style={{ marginTop: 0, borderTopLeftRadius: 0, borderTopRightRadius: 0 }}>
          {loading ? (
            <div className="dash-skeleton" style={{ height: 120, borderRadius: 6 }} />
          ) : discounts.length === 0 ? (
            <div className="dash-empty">
              <div className="dash-empty-icon">🏷️</div>
              <div>No discount codes synced yet.</div>
              <button className="dash-topbar-btn dash-btn-teal" style={{ marginTop: 12 }} onClick={sync}>Sync Now</button>
            </div>
          ) : (
            <div className="dash-table-wrap">
              <table className="dash-data-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Discount</th>
                    <th>Used</th>
                    <th>Limit</th>
                    <th>Starts</th>
                    <th>Expires</th>
                    <th>Synced</th>
                  </tr>
                </thead>
                <tbody>
                  {discounts.map(d => (
                    <tr key={d.id}>
                      <td>
                        <span style={{ fontFamily: 'var(--font-dm-mono, monospace)', fontWeight: 700, color: 'var(--teal)', fontSize: '0.85rem', background: 'rgba(13,148,136,0.08)', padding: '2px 8px', borderRadius: 6 }}>
                          {d.discount_code}
                        </span>
                      </td>
                      <td style={{ fontWeight: 700, color: 'var(--navy)' }}>{fmtDiscount(d)}</td>
                      <td style={{ fontFamily: 'var(--font-dm-mono, monospace)', fontSize: '0.82rem' }}>{d.usage_count}</td>
                      <td style={{ fontFamily: 'var(--font-dm-mono, monospace)', fontSize: '0.82rem' }}>{d.usage_limit ?? '∞'}</td>
                      <td style={{ color: 'var(--muted)', fontSize: '0.78rem' }}>{fmtDate(d.starts_at)}</td>
                      <td style={{ color: d.ends_at && new Date(d.ends_at) < new Date() ? '#EF4444' : 'var(--muted)', fontSize: '0.78rem' }}>
                        {fmtDate(d.ends_at)}
                      </td>
                      <td style={{ color: 'var(--muted)', fontSize: '0.75rem' }}>{fmtDate(d.synced_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Billing ────────────────────────────────────────────────────
interface InvoiceRow { id: string; date: string; description: string; amount: string; status: string | null; pdf: string | null; hosted_url: string | null; }
interface PaymentMethod { brand: string; last4: string; }

function Billing({ plan, aiCouponCount, activeDealCount }: { plan: Plan; aiCouponCount: number; activeDealCount: number }) {
  const [checkoutLoading, setCheckoutLoading] = useState<Plan | null>(null);
  const [portalLoading,   setPortalLoading]   = useState(false);
  const [invoices,        setInvoices]        = useState<InvoiceRow[]>([]);
  const [paymentMethod,   setPaymentMethod]   = useState<PaymentMethod | null>(null);
  const [invoicesLoading, setInvoicesLoading] = useState(true);
  const [toast,           setToast]           = useState('');

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 4000); };

  // Load invoices + payment method on mount
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/stripe/invoices');
        if (res.ok) {
          const data = await res.json();
          setInvoices(data.invoices || []);
          setPaymentMethod(data.paymentMethod || null);
        }
      } catch { /* no billing account yet */ }
      finally { setInvoicesLoading(false); }
    })();
  }, []);

  // Handle plan upgrade (redirects to Stripe Checkout)
  const handleUpgrade = async (newPlan: Plan) => {
    if (newPlan === 'free' || newPlan === plan) return;
    setCheckoutLoading(newPlan);
    try {
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: newPlan }),
      });
      const data = await res.json();
      if (!res.ok) { showToast(data.error || 'Checkout failed'); return; }
      window.location.href = data.url;
    } catch {
      showToast('Failed to start checkout. Please try again.');
    } finally {
      setCheckoutLoading(null);
    }
  };

  // Handle downgrade / manage via Stripe Customer Portal
  const handlePortal = async () => {
    setPortalLoading(true);
    try {
      const res = await fetch('/api/stripe/portal', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) { showToast(data.error || 'Could not open billing portal'); return; }
      window.location.href = data.url;
    } catch {
      showToast('Failed to open billing portal. Please try again.');
    } finally {
      setPortalLoading(false);
    }
  };

  const tiers: { name: string; id: Plan; price: string; mo: string; features: string[] }[] = [
    { name:'Free',    id:'free',    price:'$0',  mo:'/mo', features:['1 active deal at a time','3 AI coupon generations/mo','Etsy shop connection','Basic analytics (7 days)'] },
    { name:'Basic',   id:'basic',   price:'$10', mo:'/mo', features:['Unlimited active deals','10 AI coupon generations/mo','Etsy + Shopify sync','30-day analytics','Priority deal placement'] },
    { name:'Premium', id:'premium', price:'$20', mo:'/mo', features:['Unlimited active deals','Unlimited AI coupons','All integrations','Full analytics history','Featured placement','Push notifications'] },
  ];

  const PLAN_ORDER: Plan[] = ['free', 'basic', 'premium'];

  const pmLabel = paymentMethod
    ? `${paymentMethod.brand.charAt(0).toUpperCase() + paymentMethod.brand.slice(1)} ···· ${paymentMethod.last4}`
    : null;

  const couponLimit = plan === 'premium' ? Infinity : plan === 'basic' ? 10 : 3;
  const dealLimit   = plan === 'free' ? 1 : Infinity;
  const couponPct   = couponLimit === Infinity ? 0 : Math.min(100, Math.round((aiCouponCount / couponLimit) * 100));
  const dealPct     = dealLimit   === Infinity ? 0 : Math.min(100, Math.round((activeDealCount / dealLimit) * 100));

  return (
    <>
      {toast && <div className="dash-toast">{toast}</div>}

      {/* Plan usage meters */}
      <div className="dash-usage-card">
        <div className="dash-usage-title">This Month&apos;s Usage</div>
        <div className="dash-usage-rows">
          <div className="dash-usage-row">
            <div className="dash-usage-label">
              <span>AI Coupon Generations</span>
              <span className="dash-usage-count">
                {aiCouponCount} / {couponLimit === Infinity ? '∞' : couponLimit}
              </span>
            </div>
            <div className="dash-usage-bar-track">
              <div
                className={`dash-usage-bar-fill${couponPct >= 90 ? ' dash-usage-bar-warn' : ''}`}
                style={{ width: couponLimit === Infinity ? '0%' : `${couponPct}%` }}
              />
            </div>
          </div>
          <div className="dash-usage-row">
            <div className="dash-usage-label">
              <span>Active Deals</span>
              <span className="dash-usage-count">
                {activeDealCount} / {dealLimit === Infinity ? '∞' : dealLimit}
              </span>
            </div>
            <div className="dash-usage-bar-track">
              <div
                className={`dash-usage-bar-fill${dealPct >= 100 ? ' dash-usage-bar-warn' : ''}`}
                style={{ width: dealLimit === Infinity ? '0%' : `${dealPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="dash-tier-grid">
        {tiers.map(t => {
          const isCurrent = plan === t.id;
          const isUpgrade = PLAN_ORDER.indexOf(t.id) > PLAN_ORDER.indexOf(plan);
          const isLoading = checkoutLoading === t.id;
          return (
            <div key={t.name} className={`dash-tier-card${isCurrent ? ' current' : ''}`}>
              {isCurrent && <div className="dash-tier-current-badge">✓ Current Plan</div>}
              <div className={`dash-tier-tag${isCurrent ? ' dash-tier-tag-teal' : ''}`}>{t.name}</div>
              <div className="dash-tier-price">{t.price}<span>{t.mo}</span></div>
              <div className="dash-tier-features">
                {t.features.map(f => <div key={f} className="dash-feat-yes">✓ {f}</div>)}
              </div>
              {isCurrent && plan !== 'free' && (
                <button
                  className="dash-tier-btn dash-btn-ghost"
                  onClick={handlePortal}
                  disabled={portalLoading}
                >
                  {portalLoading ? 'Opening portal…' : '⚙️ Manage / Cancel'}
                </button>
              )}
              {!isCurrent && isUpgrade && (
                <button
                  className="dash-tier-btn dash-btn-teal"
                  onClick={() => handleUpgrade(t.id)}
                  disabled={isLoading || !!checkoutLoading}
                >
                  {isLoading ? 'Redirecting to Stripe…' : `↑ Upgrade to ${t.name}`}
                </button>
              )}
              {!isCurrent && !isUpgrade && t.id !== 'free' && (
                <button
                  className="dash-tier-btn dash-btn-ghost"
                  onClick={handlePortal}
                  disabled={portalLoading}
                >
                  {portalLoading ? 'Opening portal…' : `↓ Downgrade to ${t.name}`}
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div className="dash-card">
        <div className="dash-card-header">
          <div className="dash-card-title">📄 Billing History</div>
          {pmLabel && <span className="dash-pill dash-pill-teal">{pmLabel}</span>}
        </div>
        {invoicesLoading ? (
          <div className="dash-skeleton" style={{ height:60, borderRadius:6, marginTop:8 }} />
        ) : invoices.length === 0 ? (
          <div style={{ color:'var(--muted)', fontSize:'0.82rem', padding:'16px 0' }}>No invoices yet. Subscribe to a plan to see billing history here.</div>
        ) : (
          <div className="dash-table-wrap" style={{ border:'none', borderRadius:0, marginTop:8 }}>
            <table className="dash-data-table" style={{ minWidth:420 }}>
              <thead><tr><th>Date</th><th>Description</th><th>Amount</th><th className="dash-col-hide-mobile">Status</th><th>Invoice</th></tr></thead>
              <tbody>
                {invoices.map(inv => (
                  <tr key={inv.id}>
                    <td style={{ whiteSpace:'nowrap' }}>{inv.date}</td>
                    <td>{inv.description}</td>
                    <td className="dash-td-bold" style={{ whiteSpace:'nowrap' }}>{inv.amount}</td>
                    <td className="dash-col-hide-mobile"><span className="dash-stat-delta dash-delta-up">Paid</span></td>
                    <td>
                      {inv.pdf
                        ? <a className="dash-action-btn dash-act-view" href={inv.pdf} target="_blank" rel="noopener noreferrer">↓ PDF</a>
                        : inv.hosted_url
                          ? <a className="dash-action-btn dash-act-view" href={inv.hosted_url} target="_blank" rel="noopener noreferrer">View</a>
                          : <span style={{ color:'var(--muted)', fontSize:'0.75rem' }}>—</span>
                      }
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

// ─── Profile ────────────────────────────────────────────────────
interface VendorProfile {
  business_name: string;
  category: string;
  zip_code: string;
  phone: string;
  website: string;
  description: string;
  logo_url: string | null;
  notif_email_redemptions: boolean;
  notif_email_weekly: boolean;
  notif_push_nearby: boolean;
  notif_sms_alerts: boolean;
}

const PROFILE_SELECT = 'business_name, category, zip_code, phone, website, description, logo_url, notif_email_redemptions, notif_email_weekly, notif_push_nearby, notif_sms_alerts';

function Profile({ vendorId, plan }: { vendorId: string | null; plan: Plan }) {
  const [loading,   setLoading]   = useState(true);
  const [saving,    setSaving]    = useState(false);
  const [uploading, setUploading] = useState(false);
  const [toast,     setToast]     = useState('');
  const [email,     setEmail]     = useState('');
  const [form,      setForm]      = useState<VendorProfile>({
    business_name: '', category: 'restaurant', zip_code: '',
    phone: '', website: '', description: '',
    logo_url: null,
    notif_email_redemptions: true, notif_email_weekly: true,
    notif_push_nearby: true, notif_sms_alerts: false,
  });
  const fileRef = useRef<HTMLInputElement>(null);

  const sb = () => createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 3500); };

  // Load vendor data from DB
  useEffect(() => {
    if (!vendorId) return;
    (async () => {
      const supabase = sb();
      const [{ data: { session } }, { data: vendor }] = await Promise.all([
        supabase.auth.getSession(),
        supabase.from('vendors').select(PROFILE_SELECT).eq('id', vendorId).single(),
      ]);
      if (session?.user?.email) setEmail(session.user.email);
      if (vendor) {
        setForm({
          business_name:             vendor.business_name            || '',
          category:                  vendor.category                 || 'restaurant',
          zip_code:                  vendor.zip_code                 || '',
          phone:                     vendor.phone                    || '',
          website:                   vendor.website                  || '',
          description:               vendor.description              || '',
          logo_url:                  vendor.logo_url                 || null,
          notif_email_redemptions:   vendor.notif_email_redemptions  ?? true,
          notif_email_weekly:        vendor.notif_email_weekly       ?? true,
          notif_push_nearby:         vendor.notif_push_nearby        ?? true,
          notif_sms_alerts:          vendor.notif_sms_alerts         ?? false,
        });
      }
      setLoading(false);
    })();
  }, [vendorId]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (key: keyof VendorProfile, val: string | boolean | null) =>
    setForm(prev => ({ ...prev, [key]: val }));

  // Save business info to DB
  const handleSave = async () => {
    if (!vendorId || saving) return;
    setSaving(true);
    try {
      const { error } = await sb().from('vendors').update({
        business_name: form.business_name,
        category:      form.category,
        zip_code:      form.zip_code,
        phone:         form.phone      || null,
        website:       form.website    || null,
        description:   form.description || null,
        logo_url:      form.logo_url,
        notif_email_redemptions: form.notif_email_redemptions,
        notif_email_weekly:      form.notif_email_weekly,
        notif_push_nearby:       form.notif_push_nearby,
        notif_sms_alerts:        form.notif_sms_alerts,
      }).eq('id', vendorId);
      if (error) throw error;
      showToast('✓ Profile saved successfully');
    } catch (err) {
      showToast(`Error: ${err instanceof Error ? err.message : 'Save failed'}`);
    } finally {
      setSaving(false);
    }
  };

  // Upload logo to Supabase Storage and save URL to vendors table
  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !vendorId) return;
    if (file.size > 2 * 1024 * 1024) { showToast('File too large — max 2MB'); return; }
    setUploading(true);
    try {
      const supabase = sb();
      const ext  = file.name.split('.').pop();
      const path = `logos/${vendorId}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from('vendor-assets')
        .upload(path, file, { upsert: true });
      if (uploadErr) throw uploadErr;
      const { data: { publicUrl } } = supabase.storage.from('vendor-assets').getPublicUrl(path);
      // Persist URL to DB immediately
      await supabase.from('vendors').update({ logo_url: publicUrl }).eq('id', vendorId);
      set('logo_url', publicUrl);
      showToast('✓ Logo uploaded');
    } catch (err) {
      showToast(`Upload failed: ${err instanceof Error ? err.message : 'Check that vendor-assets bucket exists in Supabase Storage'}`);
    } finally {
      setUploading(false);
    }
  };

  const CATEGORY_LABELS: Record<string, string> = {
    restaurant: '🍽️  Restaurant',
    retail:     '🛍️  Retail',
    service:    '🔧  Service',
    grocery:    '🥦  Grocery',
  };

  if (loading) {
    return (
      <div className="dash-profile-grid">
        <div className="dash-avatar-card">
          <div className="dash-skeleton" style={{ width:80, height:80, borderRadius:'50%' }} />
        </div>
        <div>
          <div className="dash-card dash-mb">
            <div className="dash-skeleton" style={{ height:200, borderRadius:6 }} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="dash-profile-grid">
      {toast && <div className="dash-toast" style={{ position:'fixed', bottom:24, right:24, zIndex:9999 }}>{toast}</div>}

      {/* Logo upload card */}
      <div className="dash-avatar-card">
        <div className="dash-avatar-big">
          {form.logo_url
            ? <img src={form.logo_url} alt="Business logo" style={{ width:80, height:80, objectFit:'cover', borderRadius:'50%' }} />
            : <span style={{ fontSize:'3rem' }}>🏪</span>
          }
        </div>
        <div className="dash-avatar-name">{form.business_name || 'Your Business'}</div>
        <div className="dash-avatar-cat">{CATEGORY_LABELS[form.category] || form.category} · {plan.charAt(0).toUpperCase() + plan.slice(1)}</div>
        <input ref={fileRef} type="file" accept="image/*" style={{ display:'none' }} onChange={handleLogoUpload} />
        <button className="dash-upload-btn" onClick={() => fileRef.current?.click()} disabled={uploading}>
          {uploading ? 'Uploading…' : '📷 Upload Logo'}
        </button>
        {form.logo_url && <div style={{ fontSize:'0.72rem', color:'var(--teal-2)', marginTop:'6px' }}>✓ Logo saved</div>}
        <div style={{ fontSize:'0.68rem', color:'var(--muted)', marginTop:'4px' }}>PNG or JPG, max 2MB</div>
        <div style={{ marginTop:'16px', borderTop:'1px solid rgba(255,255,255,0.06)', paddingTop:'14px', width:'100%' }}>
          <div style={{ fontSize:'0.7rem', color:'var(--muted)', marginBottom:'4px' }}>Account Email</div>
          <div style={{ fontSize:'0.8rem', color:'var(--text-dim)', wordBreak:'break-all' }}>{email || '—'}</div>
        </div>
      </div>

      <div>
        {/* Business info form */}
        <div className="dash-card dash-mb">
          <div className="dash-card-title" style={{ marginBottom:'16px' }}>Business Information</div>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'14px' }}>
            <div className="dash-form-group" style={{ marginBottom:0 }}>
              <label className="dash-form-label">Business Name</label>
              <input className="dash-form-input" type="text" value={form.business_name}
                onChange={e => set('business_name', e.target.value)} />
            </div>
            <div className="dash-form-group" style={{ marginBottom:0 }}>
              <label className="dash-form-label">Category</label>
              <select className="dash-form-select" value={form.category}
                onChange={e => set('category', e.target.value)}>
                {Object.entries(CATEGORY_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </div>
            <div className="dash-form-group" style={{ marginBottom:0 }}>
              <label className="dash-form-label">ZIP Code</label>
              <input className="dash-form-input" type="text" value={form.zip_code}
                onChange={e => set('zip_code', e.target.value)} />
            </div>
            <div className="dash-form-group" style={{ marginBottom:0 }}>
              <label className="dash-form-label">Phone</label>
              <input className="dash-form-input" type="text" placeholder="(410) 555-0123"
                value={form.phone} onChange={e => set('phone', e.target.value)} />
            </div>
            <div className="dash-form-group" style={{ marginBottom:0 }}>
              <label className="dash-form-label">Website</label>
              <input className="dash-form-input" type="text" placeholder="yourbusiness.com"
                value={form.website} onChange={e => set('website', e.target.value)} />
            </div>
            <div className="dash-form-group" style={{ marginBottom:0 }}>
              <label className="dash-form-label">Account Email</label>
              <input className="dash-form-input" type="email" value={email} disabled
                style={{ opacity:0.5, cursor:'not-allowed' }} />
            </div>
          </div>
          <div className="dash-form-group" style={{ marginTop:'14px' }}>
            <label className="dash-form-label">Business Description</label>
            <textarea className="dash-form-textarea" placeholder="Tell customers about your business…"
              value={form.description} onChange={e => set('description', e.target.value)} />
          </div>
          <div style={{ marginTop:'12px', display:'flex', alignItems:'center', gap:'12px' }}>
            <button className="dash-topbar-btn dash-btn-teal" onClick={handleSave} disabled={saving}>
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </div>

        {/* Notification toggles */}
        <div className="dash-card">
          <div className="dash-card-title" style={{ marginBottom:'4px' }}>🔔 Notifications</div>
          <div className="dash-card-sub" style={{ marginBottom:'16px' }}>Choose how you&apos;d like to be notified</div>
          {([
            { key:'notif_email_redemptions', label:'Email: Coupon Redemptions',    sub:'Get notified each time a coupon is redeemed' },
            { key:'notif_email_weekly',      label:'Email: Weekly Performance',    sub:'Weekly summary of views and redemptions' },
            { key:'notif_push_nearby',       label:'Push: Nearby Customer Alerts', sub:'Notify when customers are near your location' },
            { key:'notif_sms_alerts',        label:'SMS: Critical Alerts',         sub:'Text messages for deal expiry reminders' },
          ] as const).map(n => (
            <div key={n.key} className="dash-notif-row">
              <div>
                <div className="dash-notif-label">{n.label}</div>
                <div className="dash-notif-sub">{n.sub}</div>
              </div>
              <Toggle
                on={form[n.key] as boolean}
                onChange={v => set(n.key, v)}
              />
            </div>
          ))}
          <div style={{ marginTop:'16px' }}>
            <button className="dash-topbar-btn dash-btn-teal" onClick={handleSave} disabled={saving}>
              {saving ? 'Saving…' : 'Save Preferences'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Main page ──────────────────────────────────────────────────
export default function DashboardPage() {
  const [activePage, setActivePage]   = useState<Page>('overview');
  const [editingDeal, setEditingDeal] = useState<DealRow | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(typeof window !== 'undefined' ? window.innerWidth > 900 : true);
  const [plan, setPlan]               = useState<Plan>('free');
  const [liveData, setLiveData]       = useState<OverviewLiveData>({
    deals: [], weeklyBars: [], weeklyLabels: [], activity: [], loading: true,
    allTimeRedemptions: 0, thisWeekRedemptions: 0, lastWeekRedemptions: 0,
  });
  const [vendorId, setVendorId]         = useState<string | null>(null);
  const [businessName, setBusinessName]           = useState('');
  const [vendorLogoUrl, setVendorLogoUrl]         = useState<string | null>(null);
  const [connectedIntegrations, setConnectedIntegrations] = useState(0);
  const [vendorCategory, setVendorCategory] = useState('restaurant');
  const [etsyConnected,    setEtsyConnected]    = useState(false);
  const [shopifyConnected, setShopifyConnected] = useState(false);
  const [shopifyShopName,  setShopifyShopName]  = useState('');
  const [aiCouponCount,    setAiCouponCount]    = useState(0);
  // Tracks whether we arrived from a successful Stripe checkout — read once at mount,
  // stored in a ref so it remains true even after we clear the URL params.
  const billingSuccessPlan = useRef<Plan | null>(
    typeof window !== 'undefined'
      ? (() => {
          const p = new URLSearchParams(window.location.search).get('plan');
          const b = new URLSearchParams(window.location.search).get('billing');
          return b === 'success' && (p === 'basic' || p === 'premium') ? p : null;
        })()
      : null
  );
  const rawMeta = PAGE_META[activePage];
  const meta = activePage === 'new-deal' && editingDeal
    ? { title: 'Edit Deal', sub: `Editing "${editingDeal.title}"` }
    : rawMeta;

  const go: GoFn = (p, deal) => { setActivePage(p); setEditingDeal(deal ?? null); setSidebarOpen(false); };

  // ── Handle Stripe redirect back ──────────────────────────────
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const billing = params.get('billing');
    const planParam = params.get('plan') as Plan | null;

    if (billing === 'success' && planParam && ['basic','premium'].includes(planParam)) {
      setPlan(planParam);
      setActivePage('billing');
      // Update DB directly — webhook may be delayed or unavailable in dev
      const supabase = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      );
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session) {
          supabase.from('vendors')
            .update({ subscription_tier: planParam })
            .eq('user_id', session.user.id)
            .then(({ error }) => { if (error) console.error('[Billing] DB update failed:', error.message); });
        }
      });
    } else if (billing === 'cancelled') {
      setActivePage('billing');
    }

    // Clean up URL params regardless
    if (billing) {
      const url = new URL(window.location.href);
      url.searchParams.delete('billing');
      url.searchParams.delete('plan');
      window.history.replaceState({}, '', url.toString());
    }
  }, []);

  // ── Live data fetch + realtime ───────────────────────────────
  useEffect(() => {
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    );
    let channel: ReturnType<typeof supabase.channel> | null = null;

    const load = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { setLiveData(p => ({ ...p, loading: false })); return; }

      const { data: vendor } = await supabase
        .from('vendors').select('id, subscription_tier, business_name, logo_url, category, etsy_shop_id, shopify_domain, shopify_shop_name, shopify_access_token, stripe_customer_id, ai_coupon_count_this_month').eq('user_id', session.user.id).maybeSingle();

      if (!vendor) { setLiveData(p => ({ ...p, loading: false })); return; }
      setVendorId(vendor.id);
      if (vendor.business_name) setBusinessName(vendor.business_name);
      if (vendor.logo_url)      setVendorLogoUrl(vendor.logo_url);
      if (vendor.category)      setVendorCategory(vendor.category);
      setEtsyConnected(!!vendor.etsy_shop_id);
      setShopifyConnected(!!(vendor.shopify_domain && vendor.shopify_access_token));
      setShopifyShopName(vendor.shopify_shop_name ?? '');
      setAiCouponCount(vendor.ai_coupon_count_this_month ?? 0);
      setConnectedIntegrations(
        [vendor.etsy_shop_id, vendor.shopify_access_token, vendor.stripe_customer_id].filter(Boolean).length
      );
      // If we just returned from a successful Stripe checkout, prefer that plan
      // over whatever is in DB (DB update may be async / webhook-delayed)
      if (billingSuccessPlan.current) {
        setPlan(billingSuccessPlan.current);
      } else if (vendor.subscription_tier) {
        setPlan(vendor.subscription_tier as Plan);
      }

      const { data: dealsData } = await supabase
        .from('deals')
        .select(DEALS_SELECT)
        .eq('vendor_id', vendor.id)
        .order('created_at', { ascending: false });

      const deals: DealRow[] = (dealsData || []) as DealRow[];
      const dealIds = deals.map(d => d.id);

      // Last 7 days labels
      const DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
      const last7 = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(); d.setDate(d.getDate() - (6 - i));
        return { key: d.toISOString().split('T')[0], label: DAYS[d.getDay()] };
      });
      const weeklyLabels = last7.map(d => d.label);

      let weeklyBars: number[] = [0,0,0,0,0,0,0];
      let activity: RedemptionRow[] = [];
      let allTimeRedemptions = 0;
      let thisWeekRedemptions = 0;
      let lastWeekRedemptions = 0;

      if (dealIds.length > 0) {
        const since7  = new Date(); since7.setDate(since7.getDate() - 6);  since7.setHours(0,0,0,0);
        const since14 = new Date(); since14.setDate(since14.getDate() - 13); since14.setHours(0,0,0,0);

        // All-time redemption count
        const { count: allCount } = await supabase
          .from('coupon_redemptions')
          .select('*', { count: 'exact', head: true })
          .in('deal_id', dealIds);
        allTimeRedemptions = allCount ?? 0;

        // Last 14 days for weekly comparison + activity feed
        const { data: redemptions } = await supabase
          .from('coupon_redemptions')
          .select('id, deal_id, created_at, deals(title, coupon_code)')
          .in('deal_id', dealIds)
          .gte('created_at', since14.toISOString())
          .order('created_at', { ascending: false })
          .limit(200);

        const rows: RedemptionRow[] = (redemptions || []) as unknown as RedemptionRow[];
        const since7Iso = since7.toISOString();
        const thisWeekRows = rows.filter(r => r.created_at >= since7Iso);
        const lastWeekRows = rows.filter(r => r.created_at < since7Iso);

        thisWeekRedemptions = thisWeekRows.length;
        lastWeekRedemptions = lastWeekRows.length;
        activity = thisWeekRows.slice(0, 10);

        const counts = last7.map(d => thisWeekRows.filter(r => r.created_at?.startsWith(d.key)).length);
        const max = Math.max(...counts, 1);
        weeklyBars = counts.map(c => Math.round((c / max) * 100));

        // Realtime subscription for activity feed
        // Use a unique name per mount so Strict Mode double-invoke doesn't get a stale subscribed channel
        channel = supabase.channel(`dashboard-redemptions-${Date.now()}`)
          .on('postgres_changes', { event:'INSERT', schema:'public', table:'coupon_redemptions' },
            (payload) => {
              const row = payload.new as { id:string; deal_id:string; created_at:string };
              if (!dealIds.includes(row.deal_id)) return;
              const deal = deals.find(d => d.id === row.deal_id);
              const newItem: RedemptionRow = {
                id: row.id, deal_id: row.deal_id, created_at: row.created_at,
                deals: deal ? { title: deal.title, coupon_code: deal.coupon_code } : null,
              };
              setLiveData(prev => ({
                ...prev,
                allTimeRedemptions: prev.allTimeRedemptions + 1,
                thisWeekRedemptions: prev.thisWeekRedemptions + 1,
                activity: [newItem, ...prev.activity].slice(0, 10),
              }));
            }
          ).subscribe();
      }

      setLiveData({ deals, weeklyBars, weeklyLabels, activity, loading: false, allTimeRedemptions, thisWeekRedemptions, lastWeekRedemptions });
    };

    load();
    return () => { if (channel) supabase.removeChannel(channel); };
  }, []);

  return (
    <div className="dash-layout">
      <Sidebar active={activePage} go={go} open={sidebarOpen} onClose={() => setSidebarOpen(false)} plan={plan} businessName={businessName} logoUrl={vendorLogoUrl} activeDeals={liveData.deals.filter(d => d.is_active).length} connectedIntegrations={connectedIntegrations} shopifyConnected={shopifyConnected} />

      <div className="dash-main">
        <div className="dash-topbar">
          <div style={{ display:'flex', alignItems:'center', gap:'12px' }}>
            <button className="dash-hamburger" onClick={() => setSidebarOpen(o => !o)} aria-label="Toggle sidebar">
              <span /><span /><span />
            </button>
            <div>
              <div className="dash-topbar-title">{meta.title}</div>
              <div className="dash-topbar-sub">{meta.sub}</div>
            </div>
          </div>
          <div className="dash-topbar-right">
            <div className="dash-notif-btn">🔔<div className="dash-notif-dot" /></div>
            <button className="dash-topbar-btn dash-btn-teal" onClick={() => go('new-deal')}>+ New Deal</button>
          </div>
        </div>

        <div className="dash-content">
          {activePage === 'overview'     && <Overview go={go} liveData={liveData} />}
          {activePage === 'deals'        && <Deals go={go} vendorId={vendorId} vendorCategory={vendorCategory} />}
          {activePage === 'new-deal'     && <CreateDeal key={editingDeal?.id ?? 'new'} go={go} initBizName={businessName} initCategory={vendorCategory} editingDeal={editingDeal} />}
          {activePage === 'analytics'    && <Analytics />}
          {activePage === 'integrations' && <Integrations plan={plan} etsyConnected={etsyConnected} shopifyConnected={shopifyConnected} shopifyShopName={shopifyShopName} />}
          {activePage === 'listings'     && <Listings shopifyShopName={shopifyShopName} />}
          {activePage === 'billing'      && <Billing plan={plan} aiCouponCount={aiCouponCount} activeDealCount={liveData.deals.filter(d => d.is_active).length} />}
          {activePage === 'profile'      && <Profile vendorId={vendorId} plan={plan} />}
        </div>
      </div>
    </div>
  );
}
