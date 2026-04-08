'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { APP_ROUTES } from '@/lib/constants';

type Page = 'overview' | 'deals' | 'new-deal' | 'analytics' | 'integrations' | 'billing' | 'profile';

// ─── Static mock data ──────────────────────────────────────────
const STATS = [
  { icon: '🏷️', iconClass: 'dash-icon-teal', value: '3',    label: 'Active Deals',         delta: '↑ 2',   deltaClass: 'dash-delta-up' },
  { icon: '👁️', iconClass: 'dash-icon-amber', value: '2,841', label: 'Deal Views (30 days)', delta: '↑ 18%', deltaClass: 'dash-delta-up' },
  { icon: '🎫', iconClass: 'dash-icon-green', value: '184',  label: 'Coupons Redeemed',     delta: '↑ 31%', deltaClass: 'dash-delta-up' },
  { icon: '💰', iconClass: 'dash-icon-blue',  value: '6.5%', label: 'Redemption Rate',      delta: '↑ 12%', deltaClass: 'dash-delta-up' },
];

const DEALS_DATA = [
  { dot: '#0D9488', name: '$5 Lunch Special (Any Slice + Drink)', meta: '⏱ 11am–3pm  ·  Expires Jul 31', redeemed: 98,  status: 'Live',    statusClass: 'dash-status-live' },
  { dot: '#F59E0B', name: 'Happy Hour: 2-for-1 Appetizers',      meta: '⏱ 3pm–5pm  ·  Daily',           redeemed: 54,  status: 'Live',    statusClass: 'dash-status-live' },
  { dot: '#3B82F6', name: 'Family Bundle: Large Pizza + 4 Drinks',meta: '⏱ 5pm–9pm  ·  Weekend only',    redeemed: 32,  status: 'Weekend', statusClass: 'dash-status-scheduled' },
];

const ACTIVITY = [
  { dotClass: 'dash-a-green', icon: '🎫', text: <><strong>Coupon redeemed</strong> — Lunch Special</>, time: '2 minutes ago  ·  Code: PMMY-JP2X4F' },
  { dotClass: 'dash-a-blue',  icon: '👁️', text: <><strong>47 new views</strong> — Happy Hour deal</>,   time: '18 minutes ago' },
  { dotClass: 'dash-a-amber', icon: '⏰', text: <><strong>Deal activated</strong> — Happy Hour 3pm window opened</>, time: 'Today at 3:00 PM' },
  { dotClass: 'dash-a-green', icon: '🎫', text: <><strong>Coupon redeemed</strong> — Lunch Special</>,  time: 'Today at 1:42 PM' },
  { dotClass: 'dash-a-red',   icon: '⏰', text: <><strong>Deal deactivated</strong> — Lunch Special 3pm window closed</>, time: 'Today at 3:00 PM' },
];

const ALL_DEALS = [
  { name: '$5 Lunch Special (Slice + Drink)',  cat: 'Restaurant', discount: '$5 Fixed',  schedule: '11am–3pm Daily',     views: '1,204', redeemed: '98',  status: 'Live',    statusClass: 'dash-status-live',    actions: ['edit','pause'] },
  { name: 'Happy Hour: 2-for-1 Appetizers',    cat: 'Restaurant', discount: 'BOGO',      schedule: '3pm–5pm Daily',      views: '867',   redeemed: '54',  status: 'Live',    statusClass: 'dash-status-live',    actions: ['edit','pause'] },
  { name: 'Family Bundle: Large Pizza + 4 Drinks', cat: 'Restaurant', discount: '20% Off', schedule: '5pm–9pm Weekends', views: '770',   redeemed: '32',  status: 'Weekend', statusClass: 'dash-status-scheduled', actions: ['edit','pause'] },
  { name: 'Early Bird Breakfast Combo',         cat: 'Restaurant', discount: '15% Off',  schedule: '6am–11am Daily',     views: '342',   redeemed: '12',  status: 'Paused',  statusClass: 'dash-status-paused',  actions: ['edit','resume'] },
  { name: "Valentine's Day Dinner Special",     cat: 'Restaurant', discount: '$10 Off',  schedule: 'Feb 14 Only',        views: '2,100', redeemed: '210', status: 'Expired', statusClass: 'dash-status-expired', actions: ['duplicate','delete'] },
];

const VIEW_BARS = [40,55,35,70,60,90,75];
const VIEW_LABELS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const BIG_BARS = [45,52,38,65,55,80,72,48,60,70,85,75,90,68];
const BIG_LABELS = ['Mar 1','3','5','7','9','11','13','15','17','19','21','23','25','27'];
const HOUR_BARS = [10,5,8,30,85,95,70,40,60,80,45,20];
const HOUR_LABELS = ['7a','8a','9a','10a','11a','12p','1p','2p','3p','4p','5p','6p'];

const PAGE_META: Record<Page, { title: string; sub: string }> = {
  'overview':     { title: 'Overview',          sub: "Welcome back! Here's what's happening today." },
  'deals':        { title: 'My Deals',           sub: 'Manage your active and scheduled deals.' },
  'new-deal':     { title: 'Create Deal',        sub: 'Fill in your deal details — AI generates the coupon.' },
  'analytics':    { title: 'Analytics',          sub: 'Track views, redemptions, and performance.' },
  'integrations': { title: 'Integrations',       sub: 'Connect your store and payment accounts.' },
  'billing':      { title: 'Billing',            sub: 'Manage your subscription and payment method.' },
  'profile':      { title: 'Business Profile',   sub: 'Update your business information and settings.' },
};

// ─── Sub-components ────────────────────────────────────────────

function Sidebar({ active, go }: { active: Page; go: (p: Page) => void }) {
  return (
    <aside className="dash-sidebar">
      <div className="dash-sidebar-logo">
        <Image src="/pmmy-logo.png" alt="PMMY.com" width={120} height={36} priority />
        <div className="dash-logo-sub">Post Marketing Materials Your Way</div>
        <div className="dash-logo-sub" style={{ opacity: 0.45, fontSize: '0.6rem' }}>Vendor Dashboard</div>
      </div>

      <div className="dash-sidebar-vendor">
        <div className="dash-vendor-avatar">🍕</div>
        <div>
          <div className="dash-vendor-name">Joe&apos;s Pizza</div>
          <div className="dash-vendor-tier">⭐ PREMIUM</div>
        </div>
      </div>

      <nav className="dash-sidebar-nav">
        <div className="dash-nav-label">Main</div>
        {([
          { id: 'overview',  icon: '📊', label: 'Overview' },
          { id: 'deals',     icon: '🏷️', label: 'My Deals', badge: '3', badgeClass: 'green' },
          { id: 'new-deal',  icon: '✨', label: 'Create Deal' },
          { id: 'analytics', icon: '📈', label: 'Analytics' },
        ] as const).map(item => (
          <div
            key={item.id}
            className={`dash-nav-item${active === item.id ? ' active' : ''}`}
            onClick={() => go(item.id as Page)}
          >
            <span className="dash-nav-icon">{item.icon}</span>
            {item.label}
            {'badge' in item && <span className={`dash-nav-badge ${item.badgeClass}`}>{item.badge}</span>}
          </div>
        ))}

        <div className="dash-nav-label">Integrations</div>
        <div
          className={`dash-nav-item${active === 'integrations' ? ' active' : ''}`}
          onClick={() => go('integrations')}
        >
          <span className="dash-nav-icon">🔗</span> Integrations
          <span className="dash-nav-badge">1</span>
        </div>

        <div className="dash-nav-label">Account</div>
        {([
          { id: 'billing', icon: '💳', label: 'Billing' },
          { id: 'profile', icon: '🏪', label: 'Business Profile' },
        ] as const).map(item => (
          <div
            key={item.id}
            className={`dash-nav-item${active === item.id ? ' active' : ''}`}
            onClick={() => go(item.id as Page)}
          >
            <span className="dash-nav-icon">{item.icon}</span>
            {item.label}
          </div>
        ))}

          <div className="dash-nav-label">Account</div>
          <Link href={APP_ROUTES.LOGOUT} className="dash-nav-item">
            <span className="dash-nav-icon">🚪</span> Sign Out
          </Link>
      </nav>

      <div className="dash-sidebar-bottom">
        <div className="dash-upgrade-card">
          <p>You&apos;re on <strong style={{ color: 'var(--amber)' }}>Premium</strong>. Unlimited deals + time-of-day automation active.</p>
          <button className="dash-upgrade-btn">Manage Subscription</button>
        </div>
      </div>
    </aside>
  );
}

function Overview({ go }: { go: (p: Page) => void }) {
  return (
    <>
      <div className="dash-stats-grid">
        {STATS.map(s => (
          <div key={s.label} className="dash-stat-card">
            <div className="dash-stat-top">
              <div className={`dash-stat-icon ${s.iconClass}`}>{s.icon}</div>
              <span className={`dash-stat-delta ${s.deltaClass}`}>{s.delta}</span>
            </div>
            <div className="dash-stat-value">{s.value}</div>
            <div className="dash-stat-label">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="dash-col-7-5">
        <div className="dash-card">
          <div className="dash-card-header">
            <div>
              <div className="dash-card-title">📊 Deal Views — Last 7 Days</div>
              <div className="dash-card-sub">Daily impressions across all active deals</div>
            </div>
            <span className="dash-pill dash-pill-teal">This Week</span>
          </div>
          <div className="dash-bar-chart">
            {VIEW_BARS.map((h, i) => (
              <div key={i} className={`dash-bar${i >= 5 ? ' hi' : ''}`} style={{ height: `${h}%` }} />
            ))}
          </div>
          <div className="dash-bar-labels">
            {VIEW_LABELS.map(l => <div key={l} className="dash-bar-label">{l}</div>)}
          </div>
        </div>

        <div className="dash-card">
          <div className="dash-card-header">
            <div>
              <div className="dash-card-title">🎯 Redemptions by Deal</div>
              <div className="dash-card-sub">Last 30 days</div>
            </div>
          </div>
          <div className="dash-donut-wrap">
            <svg width="90" height="90" viewBox="0 0 90 90" className="dash-donut-svg">
              <circle cx="45" cy="45" r="32" fill="none" stroke="#E2E8F0" strokeWidth="14"/>
              <circle cx="45" cy="45" r="32" fill="none" stroke="#0D9488" strokeWidth="14" strokeDasharray="80 121" strokeDashoffset="25" transform="rotate(-90 45 45)"/>
              <circle cx="45" cy="45" r="32" fill="none" stroke="#F59E0B" strokeWidth="14" strokeDasharray="60 141" strokeDashoffset="-55" transform="rotate(-90 45 45)"/>
              <circle cx="45" cy="45" r="32" fill="none" stroke="#3B82F6" strokeWidth="14" strokeDasharray="40 161" strokeDashoffset="-115" transform="rotate(-90 45 45)"/>
            </svg>
            <div className="dash-donut-legend">
              {[['#0D9488','Lunch Special','98'],['#F59E0B','Happy Hour 2-for-1','54'],['#3B82F6','Family Bundle','32']].map(([c,l,v]) => (
                <div key={l} className="dash-legend-item">
                  <div className="dash-legend-dot" style={{ background: c }} />
                  <span className="dash-legend-label">{l}</span>
                  <span className="dash-legend-val">{v}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="dash-two-col">
        <div className="dash-card">
          <div className="dash-card-header">
            <div>
              <div className="dash-card-title">🏷️ Active Deals</div>
              <div className="dash-card-sub">Currently live on PMMY</div>
            </div>
            <button className="dash-topbar-btn dash-btn-ghost" style={{ fontSize: '0.74rem', padding: '5px 10px' }} onClick={() => go('deals')}>View All</button>
          </div>
          <div className="dash-deal-list">
            {DEALS_DATA.map(d => (
              <div key={d.name} className="dash-deal-row">
                <div className="dash-deal-dot" style={{ background: d.dot }} />
                <div className="dash-deal-info">
                  <div className="dash-deal-name">{d.name}</div>
                  <div className="dash-deal-meta">{d.meta}</div>
                </div>
                <div className="dash-deal-stat">
                  <div className="dash-deal-stat-num">{d.redeemed}</div>
                  <div className="dash-deal-stat-label">redeemed</div>
                </div>
                <span className={`dash-deal-status ${d.statusClass}`}>{d.status}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="dash-card">
          <div className="dash-card-header">
            <div>
              <div className="dash-card-title">⚡ Recent Activity</div>
              <div className="dash-card-sub">Live updates</div>
            </div>
          </div>
          <div className="dash-activity-feed">
            {ACTIVITY.map((a, i) => (
              <div key={i} className="dash-activity-item">
                <div className={`dash-activity-dot ${a.dotClass}`}>{a.icon}</div>
                <div>
                  <div className="dash-activity-main">{a.text}</div>
                  <div className="dash-activity-time">{a.time}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

function Deals({ go }: { go: (p: Page) => void }) {
  return (
    <>
      <div className="dash-section-header">
        <div>
          <div className="dash-section-title">All Deals</div>
          <div className="dash-section-meta">5 total · 3 active · 1 paused · 1 expired</div>
        </div>
        <button className="dash-topbar-btn dash-btn-teal" onClick={() => go('new-deal')}>+ Create New Deal</button>
      </div>
      <div className="dash-table-wrap">
        <table className="dash-data-table">
          <thead>
            <tr>
              <th>Deal Name</th><th>Category</th><th>Discount</th>
              <th>Schedule</th><th>Views</th><th>Redeemed</th>
              <th>Status</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {ALL_DEALS.map(d => (
              <tr key={d.name}>
                <td className="dash-td-bold">{d.name}</td>
                <td><span className="dash-pill dash-pill-teal">{d.cat}</span></td>
                <td>{d.discount}</td>
                <td>{d.schedule}</td>
                <td>{d.views}</td>
                <td>{d.redeemed}</td>
                <td><span className={`dash-deal-status ${d.statusClass}`}>{d.status}</span></td>
                <td>
                  {d.actions.includes('edit')      && <button className="dash-action-btn dash-act-edit">Edit</button>}
                  {d.actions.includes('pause')     && <button className="dash-action-btn dash-act-pause">Pause</button>}
                  {d.actions.includes('resume')    && <button className="dash-action-btn dash-act-view">Resume</button>}
                  {d.actions.includes('duplicate') && <button className="dash-action-btn dash-act-view">Duplicate</button>}
                  {d.actions.includes('delete')    && <button className="dash-action-btn dash-act-delete">Delete</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function CreateDeal() {
  const [headline, setHeadline] = useState('$5 Lunch Special — Any Slice + Drink');
  const [discount, setDiscount] = useState('$5 OFF');
  const [style, setStyle] = useState('Bold');
  const code = 'PMMY-JP8K2R';

  return (
    <div className="dash-generator-wrap">
      {/* Left: Form */}
      <div>
        <div className="dash-card dash-mb">
          <div className="dash-card-title">✨ AI Coupon Generator</div>
          <div className="dash-card-sub">Fill in your deal details — AI generates the coupon automatically</div>

          <div className="dash-form-group">
            <label className="dash-form-label">Deal Headline <span>(what&apos;s the offer?)</span></label>
            <input className="dash-form-input" type="text" value={headline} onChange={e => setHeadline(e.target.value)} />
          </div>
          <div className="dash-form-group">
            <label className="dash-form-label">Category</label>
            <select className="dash-form-select">
              <option>🍽️  Restaurant</option>
              <option>🛍️  Retail / Clothing</option>
              <option>🔧  Service</option>
              <option>🥦  Grocery / Produce</option>
            </select>
          </div>
          <div className="dash-form-group">
            <label className="dash-form-label">Discount Amount <span>(e.g. 20%, $5, BOGO)</span></label>
            <input className="dash-form-input" type="text" value={discount} onChange={e => setDiscount(e.target.value)} />
          </div>
          <div className="dash-form-group">
            <label className="dash-form-label">Additional Details <span>(optional)</span></label>
            <textarea className="dash-form-textarea" placeholder="e.g. Valid Mon–Fri. Dine-in only." defaultValue="Valid Mon–Fri. Dine-in and takeout." />
          </div>
          <div className="dash-form-group" style={{ marginBottom: 0 }}>
            <label className="dash-form-label">Coupon Style</label>
            <div className="dash-style-pills">
              {['Bold','Minimal','Playful'].map(s => (
                <div key={s} className={`dash-style-pill${style === s ? ' active' : ''}`} onClick={() => setStyle(s)}>{s}</div>
              ))}
            </div>
          </div>
        </div>

        <div className="dash-card">
          <div className="dash-card-title">⏰ Time-of-Day Schedule</div>
          <div className="dash-card-sub">Set when this deal auto-activates (Premium feature)</div>
          <div className="dash-time-grid">
            <div className="dash-form-group" style={{ marginBottom: 0 }}>
              <label className="dash-form-label">Start Time</label>
              <select className="dash-form-select">
                <option>Always On</option><option>6:00 AM</option><option>8:00 AM</option>
                <option selected>11:00 AM</option><option>12:00 PM</option><option>3:00 PM</option>
              </select>
            </div>
            <div className="dash-form-group" style={{ marginBottom: 0 }}>
              <label className="dash-form-label">End Time</label>
              <select className="dash-form-select">
                <option>Always On</option><option>11:00 AM</option>
                <option selected>3:00 PM</option><option>5:00 PM</option><option>8:00 PM</option>
              </select>
            </div>
          </div>
          <div className="dash-time-preset">
            <span className="dash-pill dash-pill-teal" style={{ cursor: 'pointer' }}>🌅 Breakfast</span>
            <span className="dash-pill dash-pill-navy" style={{ cursor: 'pointer' }}>☀️ Lunch</span>
            <span className="dash-pill dash-pill-navy" style={{ cursor: 'pointer' }}>💤 Slow Hours</span>
            <span className="dash-pill dash-pill-navy" style={{ cursor: 'pointer' }}>🌙 Dinner</span>
          </div>
        </div>
      </div>

      {/* Right: Preview */}
      <div>
        <div className="dash-preview-card">
          <div className="dash-preview-label">⚡ Live Preview</div>

          <div className="dash-cp-card">
            <div className="dash-cp-category">🍽️ Restaurant · Joe&apos;s Pizza</div>
            <div className="dash-cp-biz">Joe&apos;s Pizza</div>
            <div className="dash-cp-deal">{discount || '$5 OFF'}</div>
            <div className="dash-cp-desc">{headline || 'Your deal headline'} · Valid Mon–Fri</div>
            <div className="dash-cp-code">{code}</div>
            <div className="dash-cp-footer">
              <div className="dash-cp-expires">Expires: Jul 31, 2026 · 11am–3pm</div>
              <div className="dash-cp-qr">
                {[1,1,0,1,1, 1,0,1,0,1, 0,1,0,1,0, 1,0,1,0,1, 1,1,0,1,1].map((b,i) => (
                  <div key={i} className={`dash-qr-dot${b ? '' : ' w'}`} />
                ))}
              </div>
            </div>
          </div>

          <div className="dash-code-label">Generated code:</div>
          <div className="dash-code-preview">{code}</div>
          <div className="dash-gen-features">✓ Unique QR code  ·  ✓ One-time use  ·  ✓ Time-locked</div>

          <div className="dash-gen-actions">
            <button className="dash-gen-btn dash-gen-primary">⚡ Regenerate</button>
            <button className="dash-gen-btn dash-gen-secondary">💾 Save Draft</button>
          </div>
          <button className="dash-gen-publish">🚀 Publish Deal</button>
        </div>
      </div>
    </div>
  );
}

function Analytics() {
  return (
    <>
      <div style={{ display: 'flex', gap: '8px', marginBottom: '20px' }}>
        <button className="dash-topbar-btn dash-btn-teal">Last 30 Days</button>
        <button className="dash-topbar-btn dash-btn-ghost">7 Days</button>
        <button className="dash-topbar-btn dash-btn-ghost">90 Days</button>
        <button className="dash-topbar-btn dash-btn-ghost">All Time</button>
      </div>

      <div className="dash-metric-row">
        {[['2,841','Total Views','↑ 18% vs last period'],['184','Total Redemptions','↑ 31% vs last period'],['6.5%','Redemption Rate','↑ 0.8pp vs last period']].map(([v,l,d]) => (
          <div key={l} className="dash-metric-mini">
            <div className="dash-metric-val">{v}</div>
            <div className="dash-metric-label">{l}</div>
            <span className="dash-stat-delta dash-delta-up" style={{ display: 'inline-block', marginTop: '6px' }}>{d}</span>
          </div>
        ))}
      </div>

      <div className="dash-card dash-mb">
        <div className="dash-card-header">
          <div>
            <div className="dash-card-title">📈 Views &amp; Redemptions Over Time</div>
            <div className="dash-card-sub">Daily breakdown for the last 30 days</div>
          </div>
          <div style={{ display: 'flex', gap: '12px', fontSize: '0.73rem', alignItems: 'center' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '5px', color: 'var(--muted)' }}>
              <span style={{ width: '10px', height: '10px', background: 'var(--teal)', borderRadius: '2px', display: 'inline-block' }} />Views
            </span>
          </div>
        </div>
        <div className="dash-big-chart">
          {BIG_BARS.map((h, i) => (
            <div key={i} className="dash-big-bar" style={{ height: `${h}%`, background: 'var(--teal)', opacity: h < 70 ? 0.65 : 1 }} />
          ))}
        </div>
        <div className="dash-big-bar-labels">
          {BIG_LABELS.map(l => <div key={l} className="dash-big-bar-label">{l}</div>)}
        </div>
      </div>

      <div className="dash-two-col">
        <div className="dash-card">
          <div className="dash-card-title" style={{ marginBottom: '4px' }}>🏆 Top Deals by Performance</div>
          <div className="dash-card-sub">Ranked by redemption rate</div>
          <table className="dash-data-table" style={{ marginTop: '8px' }}>
            <thead><tr><th>Deal</th><th>Views</th><th>Redeemed</th><th>Rate</th></tr></thead>
            <tbody>
              {[['Lunch Special','1,204','98','8.1%'],['Happy Hour 2-for-1','867','54','6.2%'],['Family Bundle','770','32','4.2%']].map(([d,v,r,rate]) => (
                <tr key={d}><td className="dash-td-bold">{d}</td><td>{v}</td><td>{r}</td><td><span className="dash-stat-delta dash-delta-up">{rate}</span></td></tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="dash-card">
          <div className="dash-card-title" style={{ marginBottom: '4px' }}>⏱ Redemptions by Hour</div>
          <div className="dash-card-sub">Peak redemption times today</div>
          <div className="dash-bar-chart" style={{ height: '80px', marginTop: '12px' }}>
            {HOUR_BARS.map((h, i) => (
              <div key={i} className={`dash-bar${h > 60 ? ' hi' : ''}`} style={{ height: `${h}%` }} />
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

function Integrations() {
  const cards = [
    { logo: '🛍️', logoClass: 'dash-int-logo-etsy',    title: 'Etsy',               statusClass: 'dash-int-connected',    status: '● Connected',
      syncs: [['Shop Name','JoesPizzaShop'],['Last Sync','Today, 6:00 AM'],['Listings Synced','24 products']], details: 'PMMY automatically surfaces your featured Etsy listings as deals and generates clearance coupons for low-stock items.', btnClass: 'dash-int-btn-manage', btnLabel: '⚙️ Manage Connection' },
    { logo: '🛒', logoClass: 'dash-int-logo-shopify', title: 'Shopify',             statusClass: 'dash-int-disconnected', status: '○ Not Connected',
      syncs: [], details: 'Connect your Shopify store to automatically generate clearance coupons when inventory drops below your threshold.', btnClass: 'dash-int-btn-connect', btnLabel: '🔗 Connect Shopify' },
    { logo: '💳', logoClass: 'dash-int-logo-stripe',  title: 'Stripe Billing',      statusClass: 'dash-int-connected',    status: '● Active — Premium Plan',
      syncs: [['Current Plan','Premium ($20/mo)'],['Next Billing','April 8, 2026'],['Payment Method','Visa ···· 4242']], details: 'Manage your subscription, update payment method, or download past invoices.', btnClass: 'dash-int-btn-manage', btnLabel: '📄 Open Billing Portal' },
    { logo: '🔔', logoClass: 'dash-int-logo-push',    title: 'Push Notifications',  statusClass: 'dash-int-connected',    status: '● Active — 847 nearby users',
      syncs: [['Radius','5 miles'],['Subscribers in Range','847 users'],['Open Rate','24.3%']], details: 'When a time-of-day deal activates, PMMY automatically sends a push notification to nearby users.', btnClass: 'dash-int-btn-manage', btnLabel: '⚙️ Manage Settings' },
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

function Billing() {
  const tiers = [
    { name: 'Free',    price: '$0',  mo: '/mo', current: false, features: ['1 deal post/month','Basic AI coupon','Standard placement'] },
    { name: 'Basic',   price: '$10', mo: '/mo', current: false, features: ['1 product ad','3 AI coupons/month','Priority placement'] },
    { name: 'Premium', price: '$20', mo: '/mo', current: true,  features: ['Unlimited deals','Time-of-day automation','Featured placement','Full analytics','Etsy/Shopify sync'] },
  ];

  return (
    <>
      <div className="dash-tier-grid">
        {tiers.map(t => (
          <div key={t.name} className={`dash-tier-card${t.current ? ' current' : ''}`}>
            <div className={`dash-tier-tag${t.current ? ' dash-tier-tag-teal' : ''}`}>{t.name}</div>
            <div className="dash-tier-price">{t.price}<span>{t.mo}</span></div>
            <div className="dash-tier-features">
              {t.features.map(f => <div key={f} className="dash-feat-yes">✓ {f}</div>)}
            </div>
            {t.current && <div className="dash-current-badge">Current Plan</div>}
          </div>
        ))}
      </div>

      <div className="dash-card">
        <div className="dash-card-title" style={{ marginBottom: '12px' }}>📄 Billing History</div>
        <table className="dash-data-table">
          <thead><tr><th>Date</th><th>Description</th><th>Amount</th><th>Status</th></tr></thead>
          <tbody>
            {[['Apr 1, 2026','Premium Plan — April','$20.00','Paid'],['Mar 1, 2026','Premium Plan — March','$20.00','Paid'],['Feb 1, 2026','Premium Plan — February','$20.00','Paid']].map(([d,desc,amt,s]) => (
              <tr key={d}><td>{d}</td><td>{desc}</td><td className="dash-td-bold">{amt}</td><td><span className="dash-stat-delta dash-delta-up">{s}</span></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Profile() {
  return (
    <div className="dash-profile-grid">
      <div className="dash-avatar-card">
        <div className="dash-avatar-big">🍕</div>
        <div className="dash-avatar-name">Joe&apos;s Pizza</div>
        <div className="dash-avatar-cat">Restaurant</div>
        <button className="dash-upload-btn">📷 Upload Logo</button>
      </div>

      <div className="dash-card">
        <div className="dash-card-title" style={{ marginBottom: '16px' }}>Business Information</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
          {[['Business Name','Joe\'s Pizza'],['Category','Restaurant'],['ZIP Code','21044'],['Phone','(410) 555-0123'],['Website','joespizza.com'],['Email','joe@joespizza.com']].map(([l, v]) => (
            <div key={l} className="dash-form-group" style={{ marginBottom: 0 }}>
              <label className="dash-form-label">{l}</label>
              <input className="dash-form-input" type="text" defaultValue={v} />
            </div>
          ))}
        </div>
        <div className="dash-form-group" style={{ marginTop: '14px' }}>
          <label className="dash-form-label">Business Description</label>
          <textarea className="dash-form-textarea" defaultValue="Authentic New York-style pizza in Columbia, MD. Family-owned since 2008." />
        </div>
        <div style={{ marginTop: '8px' }}>
          <button className="dash-topbar-btn dash-btn-teal">Save Changes</button>
        </div>
      </div>
    </div>
  );
}

// ─── Main page ─────────────────────────────────────────────────
export default function DashboardPage() {
  const [activePage, setActivePage] = useState<Page>('overview');
  const meta = PAGE_META[activePage];

  return (
    <div className="dash-layout">
      <Sidebar active={activePage} go={setActivePage} />

      <div className="dash-main">
        <div className="dash-topbar">
          <div>
            <div className="dash-topbar-title">{meta.title}</div>
            <div className="dash-topbar-sub">{meta.sub}</div>
          </div>
          <div className="dash-topbar-right">
            <div className="dash-notif-btn">
              🔔<div className="dash-notif-dot" />
            </div>
            <button className="dash-topbar-btn dash-btn-teal" onClick={() => setActivePage('new-deal')}>
              + New Deal
            </button>
          </div>
        </div>

        <div className="dash-content">
          {activePage === 'overview'     && <Overview go={setActivePage} />}
          {activePage === 'deals'        && <Deals go={setActivePage} />}
          {activePage === 'new-deal'     && <CreateDeal />}
          {activePage === 'analytics'    && <Analytics />}
          {activePage === 'integrations' && <Integrations />}
          {activePage === 'billing'      && <Billing />}
          {activePage === 'profile'      && <Profile />}
        </div>
      </div>
    </div>
  );
}
