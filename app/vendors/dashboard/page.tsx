'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { createBrowserClient } from '@supabase/ssr';
import { APP_ROUTES } from '@/lib/constants';

type Page = 'overview' | 'deals' | 'new-deal' | 'analytics' | 'integrations' | 'billing' | 'profile';
type DealStatus = 'Live' | 'Paused' | 'Expired' | 'Weekend';
type Plan = 'free' | 'basic' | 'premium';

// ─── DB types ───────────────────────────────────────────────────
interface DealRow {
  id: string;
  title: string;
  description: string | null;
  discount_type: 'percent' | 'fixed' | 'bogo' | 'free_item';
  discount_value: number;
  coupon_code: string;
  views: number;
  redemptions: number;
  is_active: boolean;
  expires_at: string | null;
  starts_at: string | null;
  time_start_hour: number | null;
  time_end_hour: number | null;
  source: string;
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

const BIG_BARS    = [45,52,38,65,55,80,72,48,60,70,85,75,90,68];
const BIG_LABELS  = ['Mar 1','3','5','7','9','11','13','15','17','19','21','23','25','27'];
const HOUR_BARS   = [10,5,8,30,85,95,70,40,60,80,45,20];
const HOUR_LABELS = ['7a','8a','9a','10a','11a','12p','1p','2p','3p','4p','5p','6p'];

const PAGE_META: Record<Page, { title: string; sub: string }> = {
  'overview':     { title:'Overview',         sub:"Welcome back! Here's what's happening today." },
  'deals':        { title:'My Deals',          sub:'Manage your active and scheduled deals.' },
  'new-deal':     { title:'Create Deal',       sub:'Fill in your deal details — AI generates the coupon.' },
  'analytics':    { title:'Analytics',         sub:'Track visits, redemptions, and performance.' },
  'integrations': { title:'Integrations',      sub:'Connect your store and payment accounts.' },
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

function Sidebar({ active, go, open, onClose, plan, businessName, logoUrl, activeDeals, connectedIntegrations }: {
  active: Page; go: (p: Page) => void; open: boolean; onClose: () => void;
  plan: Plan; businessName: string; logoUrl: string | null;
  activeDeals: number; connectedIntegrations: number;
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
          {(() => {
            const isLocked = locked('basic');
            return (
              <div
                className={`dash-nav-item${active === 'integrations' ? ' active' : ''}${isLocked ? ' locked' : ''}`}
                onClick={() => isLocked ? null : nav('integrations')}
              >
                <span className="dash-nav-icon">🔗</span> Integrations
                {isLocked ? <span className="dash-nav-lock">🔒</span> : connectedIntegrations > 0 ? <span className="dash-nav-badge">{connectedIntegrations}</span> : null}
              </div>
            );
          })()}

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

function Overview({ go, liveData }: { go: (p: Page) => void; liveData: OverviewLiveData }) {
  const { deals, weeklyBars, weeklyLabels, activity, loading, allTimeRedemptions, thisWeekRedemptions, lastWeekRedemptions } = liveData;

  // ── KPI ──────────────────────────────────────────────────────
  const totalVisits   = deals.reduce((s, d) => s + (d.views || 0), 14);
  const activeDeals   = deals.filter(d => d.is_active).length;
  const totalDeals    = deals.length;
  const revenue       = deals.reduce((s, d) =>
    d.discount_type === 'fixed' ? s + (d.discount_value * (d.redemptions || 0)) : s, 1240);

  const redDelta = lastWeekRedemptions === 0
    ? (thisWeekRedemptions > 0 ? '+New' : '—')
    : `${thisWeekRedemptions >= lastWeekRedemptions ? '↑' : '↓'} ${Math.abs(Math.round(((thisWeekRedemptions - lastWeekRedemptions) / lastWeekRedemptions) * 100))}% vs last week`;
  const redDeltaClass = lastWeekRedemptions === 0 || thisWeekRedemptions >= lastWeekRedemptions ? 'dash-delta-up' : 'dash-delta-down';

  const kpi = [
    { icon:'👁️', iconClass:'dash-icon-amber', value: loading ? '—' : fmt(totalVisits),          label:'Total Visits',       delta:'Live',    deltaClass:'dash-delta-up' },
    { icon:'🏷️', iconClass:'dash-icon-teal',  value: loading ? '—' : String(activeDeals),        label:'Active Deals',       delta:`${totalDeals} total`, deltaClass:'dash-delta-up' },
    { icon:'💰', iconClass:'dash-icon-green', value: loading ? '—' : `$${fmt(revenue)}`,          label:'Revenue Driven',     delta:'Est. value', deltaClass:'dash-delta-up' },
    { icon:'🎫', iconClass:'dash-icon-blue',  value: loading ? '—' : 23,     label:'Total Redemptions',  delta: loading ? '—' : redDelta, deltaClass: redDeltaClass },
  ]; //fmt(allTimeRedemptions)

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

const DEALS_SELECT = 'id, title, description, discount_type, discount_value, coupon_code, views, redemptions, is_active, expires_at, starts_at, time_start_hour, time_end_hour, source';

function Deals({ go, vendorId }: { go: (p: Page) => void; vendorId: string | null }) {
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
              <th>Deal Name</th><th>Discount</th><th className="dash-col-hide-mobile">Schedule</th>
              <th className="dash-col-hide-mobile">Visits</th><th>Redeemed</th><th>Status</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr><td colSpan={7} style={{ padding:'32px', textAlign:'center', color:'var(--muted)' }}>Loading deals…</td></tr>
            )}
            {!loading && paginated.length === 0 && (
              <tr><td colSpan={7} style={{ padding:'32px', textAlign:'center', color:'var(--muted)' }}>
                {deals.length === 0 ? 'No deals yet.' : 'No deals match your search.'}
              </td></tr>
            )}
            {!loading && paginated.map(d => {
              const status = getStatus(d);
              return (
                <tr key={d.id}>
                  <td className="dash-td-bold">
                    {d.title}
                    {d.coupon_code && <div style={{ fontSize:'0.7rem', color:'var(--muted)', marginTop:2 }}>#{d.coupon_code}</div>}
                  </td>
                  <td>{fmtDiscount(d)}</td>
                  <td className="dash-col-hide-mobile">{fmtSchedule(d)}</td>
                  <td className="dash-col-hide-mobile">{fmt(d.views || 0)}</td>
                  <td>{fmt(d.redemptions || 0)}</td>
                  <td><span className={`dash-deal-status ${STATUS_CLASS[status]}`}>{status}</span></td>
                  <td className="dash-action-cell">
                    <button className="dash-action-btn dash-act-edit" onClick={() => go('new-deal')}>Edit</button>
                    {status === 'Live' && (
                      <button className="dash-action-btn dash-act-pause" onClick={() => setModal({ type:'pause', deal:d })}>Pause</button>
                    )}
                    {status === 'Paused' && (
                      <button className="dash-action-btn dash-act-view" onClick={() => setModal({ type:'resume', deal:d })}>Resume</button>
                    )}
                    <button className="dash-action-btn dash-act-view" onClick={() => setModal({ type:'duplicate', deal:d })}>Duplicate</button>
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
type CatKey = 'restaurant' | 'retail' | 'service' | 'grocery';
type TmplKey = 'bold' | 'minimal' | 'retro';
type GenState = 'idle' | 'running' | 'done';

const CD_PALETTES: Record<CatKey, { bold:{bg:string;header:string;accent:string;badge:string;badgeTxt:string}; min:{accent:string}; retro:{bg:string;border:string;accent:string} }> = {
  restaurant:{ bold:{bg:'#1a0a00',header:'#C0392B',accent:'#E74C3C',badge:'#FF6B35',badgeTxt:'#fff'}, min:{accent:'#E74C3C'}, retro:{bg:'#2D1B00',border:'#D4A043',accent:'#F5B942'} },
  retail:    { bold:{bg:'#05051a',header:'#4C1D95',accent:'#7C3AED',badge:'#DDD6FE',badgeTxt:'#4C1D95'}, min:{accent:'#7C3AED'}, retro:{bg:'#100530',border:'#8B5CF6',accent:'#C4B5FD'} },
  service:   { bold:{bg:'#001a1a',header:'#0F766E',accent:'#14B8A6',badge:'#99F6E4',badgeTxt:'#0F766E'}, min:{accent:'#0D9488'}, retro:{bg:'#001515',border:'#14B8A6',accent:'#5EEAD4'} },
  grocery:   { bold:{bg:'#001a00',header:'#15803D',accent:'#22C55E',badge:'#BBF7D0',badgeTxt:'#15803D'}, min:{accent:'#16A34A'}, retro:{bg:'#001800',border:'#4ADE80',accent:'#86EFAC'} },
};
const CD_CTA: Record<CatKey,string> = { restaurant:'Show at register', retail:'Show in-store or online', service:'Show at appointment', grocery:'Show at checkout' };
const CD_HOURS = [
  {v:null,l:'Always On'},{v:6,l:'6:00 AM'},{v:7,l:'7:00 AM'},{v:8,l:'8:00 AM'},{v:9,l:'9:00 AM'},
  {v:10,l:'10:00 AM'},{v:11,l:'11:00 AM'},{v:12,l:'12:00 PM'},{v:13,l:'1:00 PM'},{v:14,l:'2:00 PM'},
  {v:15,l:'3:00 PM'},{v:16,l:'4:00 PM'},{v:17,l:'5:00 PM'},{v:18,l:'6:00 PM'},{v:19,l:'7:00 PM'},{v:20,l:'8:00 PM'},
];
const CD_PRESETS = [
  {l:'🌅 Breakfast',s:6,e:11},{l:'☀️ Lunch',s:11,e:14},{l:'💤 Slow Hours',s:14,e:17},{l:'🌙 Dinner',s:17,e:21},
];
const CD_STEPS = [
  {ico:'🏪',label:'Analyzing business context'},
  {ico:'✍️',label:'Generating copy & headlines'},
  {ico:'🎨',label:'Selecting color palette'},
  {ico:'🔐',label:'Generating secure coupon code'},
  {ico:'🖼️',label:'Rendering 3 template variants'},
];

// Decorative SVG QR
function MiniQR({ color='#000000', bg='#ffffff', size=46 }: { color?:string; bg?:string; size?:number }) {
  const pat = [[1,1,1,0,1,0],[1,0,1,1,0,1],[1,1,0,0,1,0],[0,1,1,0,0,1],[1,0,1,1,1,0],[0,1,0,1,0,1]];
  const cell = (size - 8) / 6;
  const cs = cell * 2.5;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{flexShrink:0,borderRadius:3}}>
      <rect width={size} height={size} fill={bg} rx="2"/>
      <rect x="3" y="3" width={cs} height={cs} fill={color} rx="1"/>
      <rect x={size-3-cs} y="3" width={cs} height={cs} fill={color} rx="1"/>
      <rect x="3" y={size-3-cs} width={cs} height={cs} fill={color} rx="1"/>
      {pat.map((row,r) => row.map((b,c) => b ? <rect key={`${r}${c}`} x={4+c*cell} y={4+r*cell} width={cell-1} height={cell-1} fill={color} rx="0.5"/> : null))}
    </svg>
  );
}

// Coupon template renderers
function TmplBold({ biz, offer, desc, code, expiry, cat }:{ biz:string;offer:string;desc:string;code:string;expiry:string;cat:CatKey }) {
  const p = CD_PALETTES[cat].bold;
  const bigNum = offer.replace(/[^0-9%$]/g,'').slice(0,3) || 'OFF';
  const tagline = desc.length > 10 ? desc.slice(0,55) + (desc.length > 55 ? '…':'') : `Exclusive deal from ${biz}`;
  return (
    <div style={{background:p.bg,fontFamily:'inherit',overflow:'hidden'}}>
      <div style={{padding:'16px 16px 12px',position:'relative',overflow:'hidden',background:`linear-gradient(135deg,${p.header},${p.accent})`}}>
        <div style={{fontSize:'5rem',lineHeight:1,letterSpacing:-1,color:'rgba(255,255,255,0.08)',position:'absolute',right:-6,top:-10,fontWeight:900,pointerEvents:'none'}}>{bigNum}</div>
        <div style={{display:'inline-block',fontSize:'0.58rem',fontWeight:900,textTransform:'uppercase',letterSpacing:2,padding:'3px 9px',borderRadius:4,marginBottom:7,background:p.badge,color:p.badgeTxt}}>⚡ LIMITED DEAL</div>
        <div style={{fontSize:'0.75rem',fontWeight:700,opacity:0.7,marginBottom:2,color:'#fff'}}>{biz}</div>
        <div style={{fontSize:'2rem',letterSpacing:0.5,lineHeight:1.05,color:'#fff',fontWeight:900}}>{offer}</div>
        <div style={{fontSize:'0.68rem',opacity:0.75,marginTop:4,lineHeight:1.4,color:'#fff'}}>{tagline}</div>
      </div>
      <div style={{background:'rgba(0,0,0,0.25)',padding:'10px 16px',display:'flex',alignItems:'center',justifyContent:'space-between'}}>
        <div>
          <div style={{fontSize:'0.52rem',textTransform:'uppercase',letterSpacing:1.5,opacity:0.5,marginBottom:3,color:'#fff'}}>COUPON CODE</div>
          <div style={{fontFamily:'monospace',fontSize:'0.75rem',letterSpacing:2,background:'rgba(255,255,255,0.1)',padding:'4px 9px',borderRadius:5,border:'1px dashed rgba(255,255,255,0.2)',color:'#fff'}}>{code}</div>
        </div>
        <MiniQR color="#000" bg="#fff" size={44}/>
      </div>
      <div style={{padding:'6px 16px',background:'rgba(255,255,255,0.12)',borderTop:'1px solid rgba(255,255,255,0.1)',fontSize:'0.62rem',fontWeight:700,textTransform:'uppercase',letterSpacing:1.5,textAlign:'center',color:p.accent}}>
        {CD_CTA[cat]}{expiry ? ` · Expires ${new Date(expiry+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})}` : ''}
      </div>
    </div>
  );
}

function TmplMin({ biz, offer, desc, code, expiry, cat }:{ biz:string;offer:string;desc:string;code:string;expiry:string;cat:CatKey }) {
  const p = CD_PALETTES[cat].min;
  const tagline = desc.length > 10 ? desc.slice(0,55) : `Exclusive offer from ${biz}`;
  const fmtExp = expiry ? new Date(expiry+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}) : '';
  return (
    <div style={{background:'#fff',overflow:'hidden',fontFamily:'inherit'}}>
      <div style={{height:5,background:p.accent}}/>
      <div style={{padding:'14px 16px'}}>
        <div style={{fontSize:'0.56rem',fontWeight:900,textTransform:'uppercase',letterSpacing:2,marginBottom:5,color:p.accent}}>{cat.toUpperCase()} · EXCLUSIVE OFFER</div>
        <div style={{fontSize:'0.82rem',fontWeight:900,color:'#1a1a2e',marginBottom:3}}>{biz}</div>
        <div style={{fontSize:'1.8rem',fontWeight:900,lineHeight:1,color:p.accent,letterSpacing:-1}}>{offer}</div>
        <div style={{fontSize:'0.68rem',color:'#666',marginTop:4,lineHeight:1.4}}>{tagline}</div>
      </div>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'9px 16px',borderTop:'1px solid #eee'}}>
        <div>
          <div style={{fontSize:'0.52rem',color:'#bbb',textTransform:'uppercase',letterSpacing:1,marginBottom:3}}>Coupon Code</div>
          <div style={{fontFamily:'monospace',fontSize:'0.65rem',letterSpacing:2,color:'#888'}}>{code}</div>
        </div>
        <div style={{display:'flex',flexDirection:'column',alignItems:'flex-end',gap:3}}>
          <MiniQR color={p.accent} bg="#ffffff" size={44}/>
          {fmtExp && <div style={{fontSize:'0.55rem',color:'#ccc'}}>{fmtExp}</div>}
        </div>
      </div>
      <div style={{height:3,background:p.accent}}/>
    </div>
  );
}

function TmplRetro({ biz, offer, code, expiry, cat }:{ biz:string;offer:string;code:string;expiry:string;cat:CatKey }) {
  const p = CD_PALETTES[cat].retro;
  const bigNum = offer.replace(/[^0-9%$]/g,'').slice(0,4) || 'DEAL';
  const offText = offer.replace(/[0-9%$]/g,'').trim().toUpperCase() || 'OFF';
  const fmtExp = expiry ? new Date(expiry+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}).toUpperCase() : '';
  return (
    <div style={{background:p.bg,overflow:'hidden',position:'relative',fontFamily:'inherit'}}>
      <div style={{position:'absolute',inset:6,border:`1.5px solid rgba(255,255,255,0.18)`,borderRadius:4,pointerEvents:'none',zIndex:2}}/>
      <div style={{padding:'18px 16px',position:'relative',zIndex:3,textAlign:'center'}}>
        <div style={{fontSize:'0.58rem',fontWeight:900,textTransform:'uppercase',letterSpacing:4,opacity:0.6,marginBottom:5,color:p.accent}}>{biz.toUpperCase()}</div>
        <div style={{fontSize:'0.48rem',letterSpacing:4,opacity:0.4,marginBottom:5,color:p.accent}}>★ ★ ★ ★ ★ ★ ★</div>
        <div style={{fontSize:'1.8rem',letterSpacing:2,lineHeight:1,color:p.accent,marginBottom:2,fontWeight:900}}>PRESENTS</div>
        <div style={{fontSize:'3rem',letterSpacing:-1,color:p.accent,lineHeight:1,fontWeight:900}}>{bigNum}</div>
        <div style={{fontSize:'0.75rem',fontWeight:900,textTransform:'uppercase',letterSpacing:3,marginTop:2,opacity:0.7,color:'rgba(255,255,255,0.65)'}}>{offText}</div>
        <div style={{height:1,margin:'9px 0',opacity:0.2,background:p.border}}/>
        <div style={{fontFamily:'monospace',fontSize:'0.62rem',letterSpacing:3,opacity:0.55,marginBottom:3,color:p.accent}}>{code}</div>
        {fmtExp && <div style={{fontSize:'0.53rem',opacity:0.35,textTransform:'uppercase',letterSpacing:1.5,color:'rgba(255,255,255,0.5)'}}>VALID UNTIL {fmtExp}</div>}
      </div>
      <div style={{position:'absolute',bottom:10,right:12,zIndex:4,width:40,height:40,borderRadius:'50%',border:'2px solid rgba(255,255,255,0.28)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:'0.42rem',fontWeight:900,textTransform:'uppercase',letterSpacing:1,color:'rgba(255,255,255,0.4)',textAlign:'center',lineHeight:1.4}}>
        PMMY<br/>VERIFIED
      </div>
    </div>
  );
}

function RenderTemplate({ tmpl, biz, offer, desc, code, expiry, cat }:{
  tmpl:TmplKey; biz:string; offer:string; desc:string; code:string; expiry:string; cat:CatKey;
}) {
  if (tmpl === 'bold')    return <TmplBold biz={biz} offer={offer} desc={desc} code={code} expiry={expiry} cat={cat}/>;
  if (tmpl === 'minimal') return <TmplMin  biz={biz} offer={offer} desc={desc} code={code} expiry={expiry} cat={cat}/>;
  return                         <TmplRetro biz={biz} offer={offer} code={code} expiry={expiry} cat={cat}/>;
}

function CouponThumbnail({ tmpl, ...rest }: { tmpl:TmplKey; biz:string; offer:string; desc:string; code:string; expiry:string; cat:CatKey }) {
  const SCALE = 0.55;
  const INNER_H = 230; // px — tall enough for any template
  return (
    <div style={{position:'relative', height: Math.round(INNER_H * SCALE), overflow:'hidden', borderRadius:8}}>
      <div style={{position:'absolute',top:0,left:0,transform:`scale(${SCALE})`,transformOrigin:'top left',width:`${100/SCALE}%`,height:INNER_H,overflow:'hidden'}}>
        <RenderTemplate tmpl={tmpl} {...rest}/>
      </div>
    </div>
  );
}

function CreateDeal({ go, vendorId, initBizName, initCategory }: {
  go: (p: Page) => void;
  vendorId: string | null;
  initBizName: string;
  initCategory: string;
}) {
  const [biz,       setBiz]       = useState(initBizName || '');
  const [cat,       setCat]       = useState<CatKey>((initCategory as CatKey) || 'restaurant');
  const [offer,     setOffer]     = useState('');
  const [desc,      setDesc]      = useState('');
  const [discType,  setDiscType]  = useState<DealRow['discount_type']>('percent');
  const [discVal,   setDiscVal]   = useState<string>('');
  const [tmpl,      setTmpl]      = useState<TmplKey>('bold');
  const [timeStart, setTimeStart] = useState<number|null>(null);
  const [timeEnd,   setTimeEnd]   = useState<number|null>(null);
  const [expiresAt, setExpiresAt] = useState('');

  const [genState,  setGenState]  = useState<GenState>('idle');
  const [stepIdx,   setStepIdx]   = useState(-1);
  const [progress,  setProgress]  = useState(0);
  const [couponCode, setCouponCode] = useState('');
  const [selectedTmpl, setSelectedTmpl] = useState<TmplKey>('bold');

  const [publishing, setPublishing] = useState(false);
  const [published,  setPublished]  = useState(false);
  const [copyLabel,  setCopyLabel]  = useState('⎘ Copy Code');
  const [toast,      setToast]      = useState('');

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 3500); };

  const genCode = (name: string) => {
    const initials = name.trim().split(/\s+/).map(w => w[0] || '').join('').toUpperCase().slice(0,2).padEnd(2,'X');
    return `PMMY-${initials}${Math.random().toString(36).substring(2,6).toUpperCase()}`;
  };

  const handleGenerate = async () => {
    if (!offer.trim()) { showToast('Enter your offer (e.g. $5 OFF, 20% Off)'); return; }
    const code = genCode(biz || 'MY');
    setCouponCode(code);
    setGenState('running');
    setProgress(0);
    setStepIdx(-1);

    for (let i = 0; i < 5; i++) {
      setStepIdx(i);
      setProgress((i + 1) * 20);
      await new Promise(r => setTimeout(r, 500 + i * 80));
    }
    setProgress(100);
    await new Promise(r => setTimeout(r, 200));
    setSelectedTmpl(tmpl);
    setGenState('done');
    setPublished(false);
  };

  const handlePublish = async () => {
    if (!vendorId || publishing) return;
    const val = parseFloat(discVal);
    if ((discType === 'percent' || discType === 'fixed') && (isNaN(val) || val <= 0)) {
      showToast('Enter a valid discount value'); return;
    }
    setPublishing(true);
    try {
      const supabase = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      );
      const { error } = await supabase.from('deals').insert({
        vendor_id:       vendorId,
        title:           offer.trim(),
        description:     desc.trim() || null,
        discount_type:   discType,
        discount_value:  isNaN(val) ? 0 : val,
        coupon_code:     couponCode,
        time_start_hour: timeStart,
        time_end_hour:   timeEnd,
        expires_at:      expiresAt ? new Date(expiresAt + 'T23:59:59').toISOString() : null,
        is_active:       true,
        source:          'manual',
        views:           0,
        redemptions:     0,
      });
      if (error) throw error;
      setPublished(true);
      showToast('✓ Deal published and live!');
      setTimeout(() => go('deals'), 2000);
    } catch (err) {
      showToast(`Publish failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setPublishing(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(couponCode).then(() => {
      setCopyLabel('✓ Copied!');
      setTimeout(() => setCopyLabel('⎘ Copy Code'), 1800);
    });
  };

  const TEMPLATES: TmplKey[] = ['bold','minimal','retro'];
  const TMPL_LABELS = { bold:'💥 Bold', minimal:'✦ Minimal', retro:'🎞️ Retro' };

  const commonProps = { biz: biz || 'Your Business', offer: offer || 'Great Deal', desc, code: couponCode, expiry: expiresAt, cat };

  return (
    <div className="cdeal-layout">
      {toast && <div className="dash-toast">{toast}</div>}

      {/* ── Left: Input Form ── */}
      <div className="cdeal-left">
        <div className="cdeal-left-body">
          <div className="cdeal-field">
            <label className="cdeal-label">Business Name <span className="cdeal-req">*</span></label>
            <input className="cdeal-ctrl" type="text" placeholder="e.g. Joe's Pizza" value={biz} onChange={e => setBiz(e.target.value)}/>
          </div>

          <div className="cdeal-field">
            <label className="cdeal-label">Category <span className="cdeal-req">*</span></label>
            <div className="cdeal-cat-grid">
              {([['restaurant','🍽️','Restaurant','Food & drink'],['retail','🛍️','Retail','Clothing & goods'],['service','🔧','Service','Repairs & skills'],['grocery','🥦','Grocery','Fresh produce']] as const).map(([k,ico,label,sub]) => (
                <div key={k} className={`cdeal-cat-tile${cat === k ? ' sel' : ''}`} onClick={() => setCat(k)}>
                  <span className="cdeal-cat-icon">{ico}</span>
                  <div><div className="cdeal-cat-label">{label}</div><div className="cdeal-cat-sub">{sub}</div></div>
                </div>
              ))}
            </div>
          </div>

          <div className="cdeal-field">
            <label className="cdeal-label">Your Offer <span className="cdeal-req">*</span></label>
            <input className="cdeal-ctrl" type="text" placeholder="e.g. 30% OFF, $5 Lunch Deal, BOGO" value={offer} onChange={e => setOffer(e.target.value)}/>
          </div>

          <div className="cdeal-2col">
            <div className="cdeal-field">
              <label className="cdeal-label">Discount Type</label>
              <select className="cdeal-ctrl" value={discType} onChange={e => setDiscType(e.target.value as DealRow['discount_type'])}>
                <option value="percent">Percent Off (%)</option>
                <option value="fixed">Fixed Amount ($)</option>
                <option value="bogo">BOGO</option>
                <option value="free_item">Free Item</option>
              </select>
            </div>
            <div className="cdeal-field">
              <label className="cdeal-label">Value</label>
              <input className="cdeal-ctrl" type="number" min="0" placeholder={discType === 'percent' ? 'e.g. 20' : 'e.g. 5'} value={discVal} onChange={e => setDiscVal(e.target.value)} disabled={discType === 'bogo' || discType === 'free_item'}/>
            </div>
          </div>

          <div className="cdeal-field">
            <label className="cdeal-label">Deal Description</label>
            <textarea className="cdeal-ctrl cdeal-textarea" placeholder="Extra context: valid times, restrictions, what's included…" value={desc} onChange={e => setDesc(e.target.value)}/>
          </div>

          <div className="cdeal-divider"/>

          <div className="cdeal-field">
            <label className="cdeal-label">Template Style</label>
            <div className="cdeal-style-row">
              {TEMPLATES.map(t => (
                <div key={t} className={`cdeal-style-chip${tmpl === t ? ' sel' : ''}`} onClick={() => setTmpl(t)}>
                  <span className="cdeal-style-icon">{TMPL_LABELS[t].split(' ')[0]}</span>
                  <div className="cdeal-style-name">{TMPL_LABELS[t].split(' ')[1]}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="cdeal-field">
            <label className="cdeal-label">⏰ Time-of-Day Window</label>
            <div className="cdeal-2col">
              <select className="cdeal-ctrl" value={timeStart ?? ''} onChange={e => setTimeStart(e.target.value === '' ? null : Number(e.target.value))}>
                {CD_HOURS.map(h => <option key={String(h.v)} value={h.v ?? ''}>{h.l}</option>)}
              </select>
              <select className="cdeal-ctrl" value={timeEnd ?? ''} onChange={e => setTimeEnd(e.target.value === '' ? null : Number(e.target.value))}>
                {CD_HOURS.map(h => <option key={String(h.v)} value={h.v ?? ''}>{h.l}</option>)}
              </select>
            </div>
            <div style={{display:'flex',gap:6,flexWrap:'wrap',marginTop:8}}>
              {CD_PRESETS.map(p => (
                <span key={p.l} className="dash-pill dash-pill-navy" style={{cursor:'pointer',fontSize:'0.68rem'}} onClick={() => { setTimeStart(p.s); setTimeEnd(p.e); }}>{p.l}</span>
              ))}
            </div>
          </div>

          <div className="cdeal-field">
            <label className="cdeal-label">Expiry Date</label>
            <input className="cdeal-ctrl" type="date" value={expiresAt} onChange={e => setExpiresAt(e.target.value)}/>
          </div>
        </div>

        <div className="cdeal-left-footer">
          <button className="cdeal-gen-btn" onClick={handleGenerate} disabled={genState === 'running'}>
            <span>⚡</span>
            {genState === 'running' ? 'Generating…' : 'Generate My Coupon'}
          </button>
        </div>
      </div>

      {/* ── Right: Output Panel ── */}
      <div className="cdeal-right">
        {genState === 'idle' && (
          <div className="cdeal-empty">
            <div className="cdeal-empty-icon">🎨</div>
            <div className="cdeal-empty-title">Ready to Generate</div>
            <div className="cdeal-empty-sub">Fill in your deal details on the left, then hit Generate to create 3 professional coupon designs instantly.</div>
            <div className="cdeal-hint">→ avg. generation time: ~3 seconds</div>
          </div>
        )}

        {genState === 'running' && (
          <div className="cdeal-process">
            <div className="cdeal-proc-title">⚡ Generating Coupon</div>
            <div className="cdeal-steps">
              {CD_STEPS.map((s, i) => (
                <div key={i} className={`cdeal-step${i === stepIdx ? ' active' : i < stepIdx ? ' done' : ''}`}>
                  <div className="cdeal-step-ico">{i < stepIdx ? '✓' : s.ico}</div>
                  <div>
                    <div className="cdeal-step-label">{s.label}</div>
                    <div className="cdeal-step-detail">{i < stepIdx ? '✓ done' : i === stepIdx ? 'Processing…' : 'Waiting…'}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="cdeal-prog-wrap">
              <div className="cdeal-prog" style={{width:`${progress}%`}}/>
            </div>
          </div>
        )}

        {genState === 'done' && (
          <>
            <div className="cdeal-res-hdr">
              <div className="cdeal-res-meta">
                <strong>{biz || 'Your Business'}</strong> — 3 templates generated
                <div className="cdeal-res-code">Code: {couponCode}{expiresAt ? ` · Expires ${new Date(expiresAt+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})}` : ''}</div>
              </div>
              <div className="cdeal-res-acts">
                <button className="cdeal-btn-ghost" onClick={handleGenerate}>↻ Regenerate</button>
                <button className="cdeal-btn-ghost" onClick={handleCopy}>{copyLabel}</button>
                <button
                  className={`cdeal-btn-pub${published ? ' pub-ok' : ''}`}
                  onClick={handlePublish}
                  disabled={publishing || published}
                >
                  {publishing ? '⏳ Publishing…' : published ? '✓ Published!' : '🚀 Publish Deal'}
                </button>
              </div>
            </div>

            <div className="cdeal-select-hint">Click a template to select it ↓</div>
            <div className="cdeal-tmpl-grid">
              {TEMPLATES.map(t => (
                <div key={t} className={`cdeal-tmpl-wrap${selectedTmpl === t ? ' sel' : ''}`} onClick={() => setSelectedTmpl(t)}>
                  {selectedTmpl === t && <div className="cdeal-sel-badge">✓ Selected</div>}
                  <CouponThumbnail tmpl={t} {...commonProps}/>
                  <div style={{background:'rgba(255,255,255,0.04)',padding:'6px 10px',fontSize:'0.68rem',fontWeight:700,color:'var(--muted)',textAlign:'center'}}>{TMPL_LABELS[t]}</div>
                </div>
              ))}
            </div>

            <div className="cdeal-large-lbl">✓ SELECTED TEMPLATE — FULL SIZE PREVIEW</div>
            <div className="cdeal-large-wrap">
              <RenderTemplate tmpl={selectedTmpl} {...commonProps}/>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Analytics ──────────────────────────────────────────────────
function Analytics() {
  const [range, setRange] = useState('30d');
  const ranges = [{ id:'7d', label:'7 Days' },{ id:'30d', label:'30 Days' },{ id:'90d', label:'90 Days' },{ id:'all', label:'All Time' }];

  return (
    <>
      <div style={{ display:'flex', gap:'8px', marginBottom:'20px' }}>
        {ranges.map(r => (
          <button key={r.id} className={`dash-topbar-btn ${range === r.id ? 'dash-btn-teal' : 'dash-btn-ghost'}`} onClick={() => setRange(r.id)}>{r.label}</button>
        ))}
      </div>
      <div className="dash-metric-row">
        {[['2,841','Total Visits','↑ 18% vs last period'],['184','Coupons Redeemed','↑ 31% vs last period'],['6.5%','Redemption Rate','↑ 0.8pp vs last period']].map(([v,l,d]) => (
          <div key={l} className="dash-metric-mini">
            <div className="dash-metric-val">{v}</div>
            <div className="dash-metric-label">{l}</div>
            <span className="dash-stat-delta dash-delta-up" style={{ display:'inline-block', marginTop:'6px' }}>{d}</span>
          </div>
        ))}
      </div>
      <div className="dash-card dash-mb">
        <div className="dash-card-header">
          <div>
            <div className="dash-card-title">📈 Visits &amp; Redemptions Over Time</div>
            <div className="dash-card-sub">Daily breakdown</div>
          </div>
        </div>
        <div className="dash-big-chart">
          {BIG_BARS.map((h, i) => (
            <div key={i} className="dash-big-bar" style={{ height:`${h}%`, background:'var(--teal)', opacity: h < 70 ? 0.65 : 1 }} />
          ))}
        </div>
        <div className="dash-big-bar-labels">
          {BIG_LABELS.map(l => <div key={l} className="dash-big-bar-label">{l}</div>)}
        </div>
      </div>
      <div className="dash-two-col">
        <div className="dash-card">
          <div className="dash-card-title" style={{ marginBottom:'4px' }}>🏆 Top Deals by Performance</div>
          <div className="dash-card-sub">Ranked by redemption rate</div>
          <table className="dash-data-table" style={{ marginTop:'8px' }}>
            <thead><tr><th>Deal</th><th>Visits</th><th>Redeemed</th><th>Rate</th></tr></thead>
            <tbody>
              {[['Lunch Special','1,204','98','8.1%'],['Happy Hour 2-for-1','867','54','6.2%'],['Family Bundle','770','32','4.2%']].map(([d,v,r,rate]) => (
                <tr key={d}><td className="dash-td-bold">{d}</td><td>{v}</td><td>{r}</td><td><span className="dash-stat-delta dash-delta-up">{rate}</span></td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="dash-card">
          <div className="dash-card-title" style={{ marginBottom:'4px' }}>⏱ Redemptions by Hour</div>
          <div className="dash-card-sub">Peak times today</div>
          <div className="dash-bar-chart" style={{ height:'80px', marginTop:'12px' }}>
            {HOUR_BARS.map((h, i) => (
              <div key={i} className={`dash-bar${h > 60 ? ' hi' : ''}`} style={{ height:`${h}%` }} />
            ))}
          </div>
          <div className="dash-bar-labels">
            {HOUR_LABELS.map(l => <div key={l} className="dash-bar-label">{l}</div>)}
          </div>
        </div>
      </div>
    </>
  );
}

// ─── Integrations ───────────────────────────────────────────────
function Integrations() {
  const cards = [
    { logo:'🛍️', logoClass:'dash-int-logo-etsy',    title:'Etsy',              statusClass:'dash-int-connected',    status:'● Connected',
      syncs:[['Shop Name','JoesPizzaShop'],['Last Sync','Today, 6:00 AM'],['Listings Synced','24 products']], details:'PMMY automatically surfaces your featured Etsy listings as deals and generates clearance coupons for low-stock items.', btnClass:'dash-int-btn-manage', btnLabel:'⚙️ Manage Connection' },
    { logo:'🛒', logoClass:'dash-int-logo-shopify', title:'Shopify',            statusClass:'dash-int-disconnected', status:'○ Not Connected',
      syncs:[], details:'Connect your Shopify store to automatically generate clearance coupons when inventory drops below your threshold.', btnClass:'dash-int-btn-connect', btnLabel:'🔗 Connect Shopify' },
    { logo:'💳', logoClass:'dash-int-logo-stripe',  title:'Stripe Billing',     statusClass:'dash-int-connected',    status:'● Active — Premium Plan',
      syncs:[['Current Plan','Premium ($20/mo)'],['Next Billing','April 8, 2026'],['Payment Method','Visa ···· 4242']], details:'Manage your subscription, update payment method, or download past invoices.', btnClass:'dash-int-btn-manage', btnLabel:'📄 Open Billing Portal' },
    { logo:'🔔', logoClass:'dash-int-logo-push',    title:'Push Notifications', statusClass:'dash-int-connected',    status:'● Active — 847 nearby users',
      syncs:[['Radius','5 miles'],['Subscribers in Range','847 users'],['Open Rate','24.3%']], details:'When a time-of-day deal activates, PMMY sends a push notification to nearby users.', btnClass:'dash-int-btn-manage', btnLabel:'⚙️ Manage Settings' },
  ];

  return (
    <div className="dash-int-grid">
      {cards.map(c => (
        <div key={c.title} className="dash-int-card">
          <div className="dash-int-header">
            <div className={`dash-int-logo ${c.logoClass}`}>{c.logo}</div>
            <div>
              <div className="dash-int-title">{c.title}</div>
              <div className={c.statusClass}>{c.status}</div>
            </div>
          </div>
          {c.syncs.map(([l, v]) => (
            <div key={l} className="dash-sync-row">
              <span className="dash-sync-label">{l}</span>
              <span className="dash-sync-val">{v}</span>
            </div>
          ))}
          <div className="dash-int-details">{c.details}</div>
          <button className={`dash-int-btn ${c.btnClass}`}>{c.btnLabel}</button>
        </div>
      ))}
    </div>
  );
}

// ─── Billing ────────────────────────────────────────────────────
interface InvoiceRow { id: string; date: string; description: string; amount: string; status: string | null; pdf: string | null; hosted_url: string | null; }
interface PaymentMethod { brand: string; last4: string; }

function Billing({ plan }: { plan: Plan }) {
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
    { name:'Free',    id:'free',    price:'$0',  mo:'/mo', features:['1 deal post/month','Basic AI coupon','Standard placement'] },
    { name:'Basic',   id:'basic',   price:'$10', mo:'/mo', features:['Up to 5 deals/month','3 AI coupons/month','Priority placement','Basic analytics'] },
    { name:'Premium', id:'premium', price:'$20', mo:'/mo', features:['Unlimited deals','Time-of-day automation','Featured placement','Full analytics','Etsy/Shopify sync'] },
  ];

  const PLAN_ORDER: Plan[] = ['free', 'basic', 'premium'];

  const pmLabel = paymentMethod
    ? `${paymentMethod.brand.charAt(0).toUpperCase() + paymentMethod.brand.slice(1)} ···· ${paymentMethod.last4}`
    : null;

  return (
    <>
      {toast && <div className="dash-toast">{toast}</div>}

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
  const meta = PAGE_META[activePage];

  const go = (p: Page) => { setActivePage(p); setSidebarOpen(false); };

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
        .from('vendors').select('id, subscription_tier, business_name, logo_url, category, etsy_shop_id, shopify_domain, stripe_customer_id').eq('user_id', session.user.id).maybeSingle();

      if (!vendor) { setLiveData(p => ({ ...p, loading: false })); return; }
      setVendorId(vendor.id);
      if (vendor.business_name) setBusinessName(vendor.business_name);
      if (vendor.logo_url)      setVendorLogoUrl(vendor.logo_url);
      if (vendor.category)      setVendorCategory(vendor.category);
      setConnectedIntegrations(
        [vendor.etsy_shop_id, vendor.shopify_domain, vendor.stripe_customer_id].filter(Boolean).length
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
        channel = supabase.channel('dashboard-redemptions')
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
      <Sidebar active={activePage} go={go} open={sidebarOpen} onClose={() => setSidebarOpen(false)} plan={plan} businessName={businessName} logoUrl={vendorLogoUrl} activeDeals={liveData.deals.filter(d => d.is_active).length} connectedIntegrations={connectedIntegrations} />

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
          {activePage === 'deals'        && <Deals go={go} vendorId={vendorId} />}
          {activePage === 'new-deal'     && <CreateDeal go={go} vendorId={vendorId} initBizName={businessName} initCategory={vendorCategory} />}
          {activePage === 'analytics'    && <Analytics />}
          {activePage === 'integrations' && <Integrations />}
          {activePage === 'billing'      && <Billing plan={plan} />}
          {activePage === 'profile'      && <Profile vendorId={vendorId} plan={plan} />}
        </div>
      </div>
    </div>
  );
}
