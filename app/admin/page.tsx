'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import './admin.css';
import VendorCategoryManager from './VendorCategoryManager';
import EmailAutomation from './EmailAutomation';

/* ─── Types ───────────────────────────────────────────────────────── */
interface ReportData {
  range: string;
  generatedAt: string;
  overview: {
    activeVendors: number; activeDeals: number;
    totalViews: number; totalRedemptions: number;
    mrr: number; tierCounts: { free: number; basic: number; premium: number };
    liveVisitors: number; totalVisits: number;
  };
  traffic: { labels: string[]; redemptionsByDay: number[]; vendorSignupsByDay: number[]; visitsByDay: number[] };
  revenue: {
    mrr: number; tierCounts: { free: number; basic: number; premium: number };
    tierBreakdown: { tier: string; count: number; revenue: number }[];
  };
  deals: {
    topDeals: { id: string; title: string; vendor: string; views: number; redemptions: number; ctr: string; category: string | null; isActive: boolean }[];
    byCategory: Record<string, number>;
    totalActive: number; totalAll: number;
  };
  vendors: {
    list: { id: string; name: string; category: string; tier: string; deals: number; redemptions: number; joinedAt: string; active: boolean }[];
    total: number; active: number; tierCounts: Record<string, number>;
  };
  redemptions: {
    total: number; byHour: number[]; byMethod: { qr: number; link: number };
    labels: string[]; byDay: number[]; recent: { id: string; method: string; dealId: string; time: string }[];
  };
  activity: { type: string; time: string; label: string; sub: string; icon: string }[];
}

type Section = 'overview' | 'traffic' | 'revenue' | 'deals' | 'vendors' | 'redemptions' | 'activity' | 'founders' | 'email';
type AccentColor = 'teal' | 'amber' | 'blue' | 'green' | 'red';
type PillColor   = 'teal' | 'green' | 'amber' | 'red' | 'blue';

/* ─── Chart helpers ───────────────────────────────────────────────── */
function drawSparkline(canvas: HTMLCanvasElement, data: number[], color: string) {
  const ctx = canvas.getContext('2d')!;
  canvas.width = canvas.offsetWidth || 200;
  canvas.height = 28;
  const w = canvas.width, h = 28;
  ctx.clearRect(0, 0, w, h);
  if (data.length < 2) return;
  const mn = Math.min(...data), mx = Math.max(...data, mn + 1);
  const pts = data.map((v, i) => ({
    x: (i / (data.length - 1)) * w,
    y: h - ((v - mn) / (mx - mn)) * (h - 4) - 2,
  }));
  ctx.beginPath();
  ctx.moveTo(pts[0].x, h);
  pts.forEach(p => ctx.lineTo(p.x, p.y));
  ctx.lineTo(pts[pts.length - 1].x, h);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, color + '40'); g.addColorStop(1, 'transparent');
  ctx.fillStyle = g; ctx.fill();
  ctx.beginPath();
  pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.stroke();
}

function drawLineChart(
  canvas: HTMLCanvasElement,
  datasets: { data: number[]; color: string }[],
  labels: string[],
  h = 160,
) {
  const ctx = canvas.getContext('2d')!;
  canvas.width = canvas.offsetWidth || 600;
  canvas.height = h;
  const w = canvas.width;
  const pad = { l: 44, r: 16, t: 12, b: 28 };
  const cw = w - pad.l - pad.r, ch = h - pad.t - pad.b;
  ctx.clearRect(0, 0, w, h);
  const allVals = datasets.flatMap(d => d.data);
  if (!allVals.length) return;
  const mn = Math.min(...allVals) * 0.9, mx = Math.max(...allVals, 1) * 1.05;
  ctx.strokeStyle = 'rgba(255,255,255,0.04)'; ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = pad.t + ch - (i / 4) * ch;
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + cw, y); ctx.stroke();
    ctx.fillStyle = '#4A6A8A'; ctx.font = '10px JetBrains Mono,monospace'; ctx.textAlign = 'right';
    ctx.fillText(Math.round(mn + (mx - mn) * (i / 4)).toLocaleString(), pad.l - 5, y + 3.5);
  }
  ctx.fillStyle = '#4A6A8A'; ctx.font = '10px JetBrains Mono,monospace'; ctx.textAlign = 'center';
  const step = Math.max(1, Math.floor(labels.length / 6));
  labels.forEach((l, i) => {
    if (i % step === 0) ctx.fillText(l, pad.l + (i / (labels.length - 1 || 1)) * cw, h - 5);
  });
  datasets.forEach(ds => {
    if (!ds.data.length) return;
    const pts = ds.data.map((v, i) => ({
      x: pad.l + (i / (ds.data.length - 1 || 1)) * cw,
      y: pad.t + ch - ((v - mn) / (mx - mn)) * ch,
    }));
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pad.t + ch);
    pts.forEach(p => ctx.lineTo(p.x, p.y));
    ctx.lineTo(pts[pts.length - 1].x, pad.t + ch);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, pad.t, 0, pad.t + ch);
    g.addColorStop(0, ds.color + '26'); g.addColorStop(1, 'transparent');
    ctx.fillStyle = g; ctx.fill();
    ctx.beginPath();
    pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.strokeStyle = ds.color; ctx.lineWidth = 1.8; ctx.lineJoin = 'round'; ctx.stroke();
    [pts[0], pts[pts.length - 1]].forEach(p => {
      ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fillStyle = ds.color; ctx.fill();
    });
  });
}

function drawBarChart(
  canvas: HTMLCanvasElement,
  data: number[],
  labels: string[],
  colors: string | string[],
  h = 180,
) {
  const ctx = canvas.getContext('2d')!;
  canvas.width = canvas.offsetWidth || 400;
  canvas.height = h;
  const w = canvas.width;
  const pad = { l: 44, r: 16, t: 12, b: 28 };
  const cw = w - pad.l - pad.r, ch = h - pad.t - pad.b;
  ctx.clearRect(0, 0, w, h);
  const mx = Math.max(...data, 1) * 1.1;
  const gap = cw / Math.max(data.length, 1);
  const bw  = gap * 0.6;
  ctx.strokeStyle = 'rgba(255,255,255,0.04)'; ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = pad.t + ch - (i / 4) * ch;
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + cw, y); ctx.stroke();
    ctx.fillStyle = '#4A6A8A'; ctx.font = '10px JetBrains Mono,monospace'; ctx.textAlign = 'right';
    ctx.fillText(Math.round(mx * (i / 4)).toLocaleString(), pad.l - 5, y + 3.5);
  }
  ctx.fillStyle = '#4A6A8A'; ctx.font = '10px JetBrains Mono,monospace'; ctx.textAlign = 'center';
  labels.forEach((l, i) => ctx.fillText(l.length > 7 ? l.slice(0, 7) : l, pad.l + gap * i + gap / 2, h - 5));
  data.forEach((v, i) => {
    const x   = pad.l + gap * i + gap / 2 - bw / 2;
    const bh  = (v / mx) * ch;
    const y   = pad.t + ch - bh;
    const clr = Array.isArray(colors) ? (colors[i] || '#00D4B8') : colors;
    const g   = ctx.createLinearGradient(0, y, 0, y + bh);
    g.addColorStop(0, clr); g.addColorStop(1, clr + '88');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.roundRect(x, y, bw, bh, 3); ctx.fill();
  });
}

function drawDonut(canvas: HTMLCanvasElement, data: number[], colors: string[]) {
  const ctx  = canvas.getContext('2d')!;
  const size = 110;
  canvas.width = canvas.height = size;
  ctx.clearRect(0, 0, size, size);
  const cx = size / 2, cy = size / 2, r = size * 0.43, ir = size * 0.27;
  const total = data.reduce((s, v) => s + v, 0) || 1;
  let start = -Math.PI / 2;
  data.forEach((v, i) => {
    const angle = (v / total) * Math.PI * 2;
    ctx.beginPath(); ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, start, start + angle);
    ctx.arc(cx, cy, ir, start + angle, start, true);
    ctx.closePath();
    ctx.fillStyle = colors[i] || '#555'; ctx.fill();
    start += angle;
  });
  ctx.beginPath(); ctx.arc(cx, cy, ir - 1, 0, Math.PI * 2);
  ctx.fillStyle = '#0D1520'; ctx.fill();
}

function drawHeatmap(container: HTMLDivElement, byHour: number[]) {
  container.innerHTML = '';
  const mx = Math.max(...byHour, 1);
  byHour.forEach((v, hr) => {
    const cell = document.createElement('div');
    cell.className = 'heat-cell';
    const t = v / mx;
    const rr = Math.round(13 + (0 - 13) * t);
    const gg = Math.round(21 + (212 - 21) * t);
    const bb = Math.round(32 + (184 - 32) * t);
    cell.style.background = `rgba(${rr},${gg},${bb},${0.15 + t * 0.85})`;
    cell.title = `${hr}:00 — ${v} redemptions`;
    container.appendChild(cell);
  });
}

/* ─── Utilities ───────────────────────────────────────────────────── */
function fmt(n: number) {
  return n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M`
       : n >= 1_000     ? `${(n / 1_000).toFixed(1)}k`
       : String(n);
}
function fmtDate(s: string) {
  return new Date(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}
function trend(arr: number[]): number {
  if (arr.length < 4) return 0;
  const half   = Math.floor(arr.length / 2);
  const first  = arr.slice(0, half).reduce((s, v) => s + v, 0) / half;
  const second = arr.slice(half).reduce((s, v) => s + v, 0) / half;
  return first === 0 ? 0 : ((second - first) / first) * 100;
}
function exportCSV(filename: string, rows: Record<string, string | number>[]) {
  if (!rows.length) return;
  const hs  = Object.keys(rows[0]);
  const csv = [hs.join(','), ...rows.map(r => hs.map(h => `"${r[h] ?? ''}"`).join(','))].join('\n');
  const a   = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: filename });
  a.click();
}

/* ─── Pill ────────────────────────────────────────────────────────── */
const PILL: Record<PillColor, { bg: string; color: string }> = {
  teal:  { bg: 'rgba(0,212,184,0.12)',  color: '#00D4B8' },
  green: { bg: 'rgba(34,197,94,0.12)',  color: '#22C55E' },
  amber: { bg: 'rgba(255,184,0,0.12)',  color: '#FFB800' },
  red:   { bg: 'rgba(255,77,109,0.12)', color: '#FF4D6D' },
  blue:  { bg: 'rgba(59,130,246,0.12)', color: '#3B82F6' },
};
function Pill({ label, color }: { label: string; color: PillColor }) {
  const s = PILL[color];
  return (
    <span style={{ display: 'inline-block', padding: '2px 9px', borderRadius: 99, fontFamily: 'JetBrains Mono,monospace', fontSize: '0.62rem', fontWeight: 500, background: s.bg, color: s.color }}>
      {label}
    </span>
  );
}

/* ─── KPI Card ────────────────────────────────────────────────────── */
const ACCENT: Record<AccentColor, string> = { teal: '#00D4B8', amber: '#FFB800', blue: '#3B82F6', green: '#22C55E', red: '#FF4D6D' };
interface KPIProps { label: string; value: string; accent: AccentColor; change?: number; spkRef?: React.RefObject<HTMLCanvasElement> }
function KPICard({ label, value, accent, change, spkRef }: KPIProps) {
  const c = ACCENT[accent];
  const up = (change ?? 0) >= 0;
  return (
    <div style={{ background: '#0D1520', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 12, padding: '18px 18px 16px', position: 'relative', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 2, background: `linear-gradient(90deg,${c},transparent)` }} />
      <div style={{ fontFamily: 'JetBrains Mono,monospace', fontSize: '0.6rem', color: '#4A6A8A', textTransform: 'uppercase', letterSpacing: '1.5px', marginBottom: 10 }}>{label}</div>
      <div style={{ fontSize: '1.9rem', fontWeight: 700, color: '#fff', letterSpacing: '-1px', lineHeight: 1 }}>{value}</div>
      {change !== undefined && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
          <span style={{ fontFamily: 'JetBrains Mono,monospace', fontSize: '0.65rem', padding: '2px 7px', borderRadius: 99, background: up ? 'rgba(34,197,94,0.12)' : 'rgba(255,77,109,0.12)', color: up ? '#22C55E' : '#FF4D6D' }}>
            {up ? '↑' : '↓'} {Math.abs(change).toFixed(1)}%
          </span>
          <span style={{ fontFamily: 'JetBrains Mono,monospace', fontSize: '0.6rem', color: '#4A6A8A' }}>vs last period</span>
        </div>
      )}
      {spkRef && <canvas ref={spkRef} style={{ height: 28, width: '100%', display: 'block', marginTop: 8 }} />}
    </div>
  );
}

/* ─── Chart Card ──────────────────────────────────────────────────── */
function ChartCard({ title, sub, meta, right, noPad, children }: { title: string; sub?: string; meta?: React.ReactNode; right?: React.ReactNode; noPad?: boolean; children: React.ReactNode }) {
  return (
    <div style={{ background: '#0D1520', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 12, overflow: 'hidden' }}>
      {title && (
        <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.04)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '0.88rem', fontWeight: 600, color: '#fff' }}>{title}</div>
            {sub && <div style={{ fontFamily: 'JetBrains Mono,monospace', fontSize: '0.62rem', color: '#4A6A8A', marginTop: 2 }}>{sub}</div>}
          </div>
          {right ?? (meta ? <div style={{ fontFamily: 'JetBrains Mono,monospace', fontSize: '0.65rem', color: '#4A6A8A' }}>{meta}</div> : null)}
        </div>
      )}
      {noPad ? children : <div style={{ padding: '18px 20px' }}>{children}</div>}
    </div>
  );
}

/* ─── Legend ──────────────────────────────────────────────────────── */
function Legend({ items }: { items: { color: string; label: string }[] }) {
  return (
    <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
      {items.map(({ color, label }) => (
        <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 5, fontFamily: 'JetBrains Mono,monospace', fontSize: '0.62rem', color: '#4A6A8A' }}>
          <div style={{ width: 8, height: 8, borderRadius: 99, background: color, flexShrink: 0 }} />
          {label}
        </div>
      ))}
    </div>
  );
}

/* ─── Nav config ──────────────────────────────────────────────────── */
const NAV: { id: Section; icon: string; label: string; badge?: string; tools?: boolean }[] = [
  { id: 'overview',    icon: '📊', label: 'Overview',        badge: 'Live' },
  { id: 'traffic',     icon: '👥', label: 'User Traffic' },
  { id: 'revenue',     icon: '💰', label: 'Revenue & Sales' },
  { id: 'deals',       icon: '🎫', label: 'Deal Performance' },
  { id: 'vendors',     icon: '🏪', label: 'Vendors' },
  { id: 'redemptions', icon: '📲', label: 'Redemptions' },
  { id: 'activity',    icon: '🔔', label: 'Activity Log', tools: true },
  { id: 'founders',    icon: '⭐', label: 'Founders',         tools: true },
  { id: 'email',       icon: '✉️', label: 'Email Automation', tools: true },
];

const TITLES: Record<Section, string> = {
  overview: 'Platform Overview', traffic: 'User Traffic', revenue: 'Revenue & Sales',
  deals: 'Deal Performance', vendors: 'Vendors', redemptions: 'Redemptions', activity: 'Activity Log',
  founders: 'Founding Vendor Applications', email: 'Email Automation',
};

const RANGES = [
  { id: '7d', label: '7D' }, { id: '30d', label: '30D' },
  { id: '90d', label: '90D' }, { id: '1y', label: '1Y' }, { id: 'all', label: 'All' },
];

const ACT_BG: Record<string, string> = {
  deal_created:  'rgba(255,184,0,0.1)',
  vendor_joined: 'rgba(34,197,94,0.1)',
  redemption:    'rgba(0,212,184,0.12)',
  upgrade:       'rgba(59,130,246,0.12)',
};
const ACT_PILL: Record<string, PillColor> = {
  deal_created: 'amber', vendor_joined: 'green', redemption: 'teal', upgrade: 'blue',
};

/* ─── Founders types ──────────────────────────────────────────────── */
interface FounderApplication {
  id: string;
  name: string;
  shop_name: string;
  shop_url: string | null;
  email: string;
  description: string | null;
  status: 'pending' | 'approved' | 'declined';
  created_at: string;
}

/* ─── Dashboard ───────────────────────────────────────────────────── */
export default function AdminDashboard() {
  const [section, setSection] = useState<Section>('overview');
  const [range,   setRange]   = useState('30d');
  const [data,    setData]    = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');
  const [updated, setUpdated] = useState('just now');

  /* founders state */
  const [founders,        setFounders]        = useState<FounderApplication[]>([]);
  const [foundersLoading, setFoundersLoading] = useState(false);
  const [foundersError,   setFoundersError]   = useState('');
  const [updatingId,      setUpdatingId]      = useState<string | null>(null);

  /* vendor roster filter */
  const [vendorCategoryFilter, setVendorCategoryFilter] = useState('all');

  /* sparkline refs (overview KPIs) */
  const spk0 = useRef<HTMLCanvasElement>(null);
  const spk1 = useRef<HTMLCanvasElement>(null);
  const spk2 = useRef<HTMLCanvasElement>(null);
  const spk3 = useRef<HTMLCanvasElement>(null);
  const spk4 = useRef<HTMLCanvasElement>(null);
  /* chart canvas refs */
  const ovLine   = useRef<HTMLCanvasElement>(null);
  const ovDonut1 = useRef<HTMLCanvasElement>(null);
  const ovDonut2 = useRef<HTMLCanvasElement>(null);
  const trLine   = useRef<HTMLCanvasElement>(null);
  const trHeat   = useRef<HTMLDivElement>(null);
  const rvBar1   = useRef<HTMLCanvasElement>(null);
  const rvBar2   = useRef<HTMLCanvasElement>(null);
  const dlLine   = useRef<HTMLCanvasElement>(null);
  const dlCat    = useRef<HTMLCanvasElement>(null);
  const vnBar    = useRef<HTMLCanvasElement>(null);
  const rdLine   = useRef<HTMLCanvasElement>(null);
  const rdCat    = useRef<HTMLCanvasElement>(null);
  const rdHour   = useRef<HTMLCanvasElement>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/reports?range=${range}`);
      if (res.status === 403) { window.location.href = '/admin/login'; return; }
      if (!res.ok) throw new Error('Failed');
      setData(await res.json());
      setUpdated('just now');
      setError('');
    } catch {
      setError('Failed to load analytics data.');
    } finally {
      setLoading(false);
    }
  }, [range]);

  const fetchFounders = useCallback(async () => {
    setFoundersLoading(true);
    setFoundersError('');
    try {
      const res = await fetch('/api/admin/founders');
      if (res.status === 403) { window.location.href = '/admin/login'; return; }
      if (!res.ok) throw new Error('Failed');
      const json = await res.json();
      setFounders(json.applications ?? []);
    } catch {
      setFoundersError('Failed to load applications.');
    } finally {
      setFoundersLoading(false);
    }
  }, []);

  const updateFounderStatus = async (id: string, status: string) => {
    setUpdatingId(id);
    try {
      const res = await fetch('/api/admin/founders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      if (!res.ok) throw new Error('Update failed');
      setFounders(prev => prev.map(f => f.id === id ? { ...f, status: status as FounderApplication['status'] } : f));
    } catch {
      alert('Failed to update status.');
    } finally {
      setUpdatingId(null);
    }
  };

  useEffect(() => { fetchData(); }, [fetchData]);
  useEffect(() => { if (section === 'founders') fetchFounders(); }, [section, fetchFounders]);

  useEffect(() => {
    if (!data) return;
    const t = setTimeout(drawCharts, 80);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, section]);

  function drawCharts() {
    if (!data) return;
    const d   = data;
    const rdD = d.redemptions.byDay;
    const vnD = d.traffic.vendorSignupsByDay;
    const lbl = d.traffic.labels;
    const cats = Object.entries(d.deals.byCategory);
    const CAT_COLORS = ['#FF4D6D', '#3B82F6', '#00D4B8', '#22C55E', '#FFB800', '#A855F7'];

    if (section === 'overview') {
      const spkData = rdD.slice(-12);
      [[spk0, '#00D4B8'], [spk1, '#22C55E'], [spk2, '#FFB800'], [spk3, '#3B82F6'], [spk4, '#FF4D6D']].forEach(([ref, color]) => {
        const c = (ref as React.RefObject<HTMLCanvasElement>).current;
        if (c) drawSparkline(c, spkData, color as string);
      });
      if (ovLine.current)   drawLineChart(ovLine.current, [{ data: rdD, color: '#00D4B8' }, { data: vnD, color: '#FFB800' }], lbl, 160);
      if (ovDonut1.current) drawDonut(ovDonut1.current, [d.redemptions.byMethod.qr || 1, d.redemptions.byMethod.link || 0], ['#00D4B8', '#FFB800']);
      if (ovDonut2.current) drawDonut(ovDonut2.current, [d.revenue.tierCounts.free || 1, d.revenue.tierCounts.basic || 0, d.revenue.tierCounts.premium || 0], ['#4A6A8A', '#00D4B8', '#FFB800']);
    }
    if (section === 'traffic') {
      if (trLine.current) drawLineChart(trLine.current, [{ data: rdD, color: '#00D4B8' }, { data: d.traffic.visitsByDay, color: '#3B82F6' }, { data: vnD, color: '#FFB800' }], lbl, 180);
      if (trHeat.current) drawHeatmap(trHeat.current, d.redemptions.byHour);
    }
    if (section === 'revenue') {
      const tb = d.revenue.tierBreakdown;
      if (rvBar1.current) drawBarChart(rvBar1.current, tb.map(x => x.revenue), tb.map(x => x.tier), ['#4A6A8A', '#00D4B8', '#FFB800'], 180);
      if (rvBar2.current) drawBarChart(rvBar2.current, tb.map(x => x.count),   tb.map(x => x.tier), ['#4A6A8A', '#00D4B8', '#FFB800'], 180);
    }
    if (section === 'deals') {
      if (dlLine.current) drawLineChart(dlLine.current, [{ data: rdD, color: '#00D4B8' }, { data: vnD, color: '#FFB800' }], lbl, 180);
      if (dlCat.current && cats.length) drawBarChart(dlCat.current, cats.map(c => c[1]), cats.map(c => c[0]), CAT_COLORS, 180);
    }
    if (section === 'vendors') {
      if (vnBar.current) drawBarChart(vnBar.current, vnD, lbl.map((l, i) => i % Math.max(1, Math.floor(lbl.length / 7)) === 0 ? l : ''), '#22C55E', 180);
    }
    if (section === 'redemptions') {
      if (rdLine.current) drawLineChart(rdLine.current, [{ data: rdD, color: '#00D4B8' }, { data: rdD.map(v => Math.floor(v * 0.6)), color: '#3B82F6' }], lbl, 180);
      if (rdCat.current && cats.length)  drawBarChart(rdCat.current, cats.map(c => c[1]), cats.map(c => c[0]), CAT_COLORS, 180);
      if (rdHour.current) drawBarChart(rdHour.current, d.redemptions.byHour, Array.from({ length: 24 }, (_, i) => i % 3 === 0 ? `${i}h` : ''), '#00D4B8', 140);
    }
  }

  /* CSV exports */
  const csv: Record<Section, () => void> = {
    overview:    () => data && exportCSV('overview.csv',    [{ activeVendors: data.overview.activeVendors, activeDeals: data.overview.activeDeals, totalViews: data.overview.totalViews, totalRedemptions: data.overview.totalRedemptions, mrr: data.overview.mrr }]),
    traffic:     () => data && exportCSV('traffic.csv',     data.traffic.labels.map((l, i) => ({ date: l, redemptions: data.redemptions.byDay[i] ?? 0, vendor_signups: data.traffic.vendorSignupsByDay[i] ?? 0 }))),
    revenue:     () => data && exportCSV('revenue.csv',     data.revenue.tierBreakdown),
    deals:       () => data && exportCSV('deals.csv',       data.deals.topDeals.map(x => ({ title: x.title, vendor: x.vendor, views: x.views, redemptions: x.redemptions, ctr: x.ctr, category: x.category ?? '', active: x.isActive ? 1 : 0 }))),
    vendors:     () => data && exportCSV('vendors.csv',     data.vendors.list.map(v => ({ name: v.name, category: v.category, tier: v.tier, deals: v.deals, redemptions: v.redemptions, joined: v.joinedAt, active: v.active ? 1 : 0 }))),
    redemptions: () => data && exportCSV('redemptions.csv', data.traffic.labels.map((l, i) => ({ date: l, redemptions: data.redemptions.byDay[i] ?? 0 }))),
    activity:    () => data && exportCSV('activity.csv',    data.activity.map(a => ({ time: a.time, type: a.type, label: a.label, entity: a.sub }))),
    founders:    () => {},
    email:       () => {},
  };

  const d = data;
  const rdRate = d ? ((d.overview.totalRedemptions / Math.max(d.overview.totalViews, 1)) * 100).toFixed(1) + '%' : '—';
  const avgRev  = d ? '$' + (d.revenue.mrr / Math.max((d.revenue.tierCounts.basic ?? 0) + (d.revenue.tierCounts.premium ?? 0), 1)).toFixed(2) : '—';
  const rdTrend = d ? trend(d.redemptions.byDay) : 0;
  const vnTrend = d ? trend(d.traffic.vendorSignupsByDay) : 0;

  if (error) return (
    <div style={{ minHeight: '100vh', background: '#080D14', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FF4D6D', fontFamily: 'JetBrains Mono,monospace' }}>⚠ {error}</div>
  );

  return (
    <div className="pa-shell">

        {/* ═══ SIDEBAR ═════════════════════════════════════════════ */}
        <div className="pa-sidebar">

          {/* Logo */}
          <div style={{ padding: '20px 18px 16px', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
            <div style={{ fontSize: '1.3rem', fontWeight: 700, color: '#fff', letterSpacing: '-0.5px' }}>
              PMMY<span style={{ color: '#00D4B8' }}>.com</span>
            </div>
            <div style={{ fontFamily: 'JetBrains Mono,monospace', fontSize: '0.58rem', color: '#4A6A8A', letterSpacing: '1px', marginTop: 3 }}>Analytics &amp; Reporting</div>
          </div>

          {/* Reports */}
          <div style={{ padding: '16px 18px 6px', fontFamily: 'JetBrains Mono,monospace', fontSize: '0.58rem', fontWeight: 500, color: '#4A6A8A', textTransform: 'uppercase', letterSpacing: '2px' }}>Reports</div>
          {NAV.filter(n => !n.tools).map(item => (
            <div key={item.id} className={`nav-item${section === item.id ? ' active' : ''}`} onClick={() => setSection(item.id)}>
              <div className="nav-icon">{item.icon}</div>
              <div className="nav-label">{item.label}</div>
              {item.badge && <div className="nav-badge">{item.badge}</div>}
            </div>
          ))}

          {/* Tools */}
          <div style={{ padding: '16px 18px 6px', marginTop: 6, fontFamily: 'JetBrains Mono,monospace', fontSize: '0.58rem', fontWeight: 500, color: '#4A6A8A', textTransform: 'uppercase', letterSpacing: '2px' }}>Tools</div>
          {NAV.filter(n => n.tools).map(item => (
            <div key={item.id} className={`nav-item${section === item.id ? ' active' : ''}`} onClick={() => setSection(item.id)}>
              <div className="nav-icon">{item.icon}</div>
              <div className="nav-label">{item.label}</div>
            </div>
          ))}

          <div style={{ flex: 1 }} />

          {/* Live widget */}
          <div style={{ margin: 14, padding: '11px 13px', background: 'rgba(34,197,94,0.07)', border: '1px solid rgba(34,197,94,0.2)', borderRadius: 9 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 4 }}>
              <div className="live-dot" />
              <span style={{ fontFamily: 'JetBrains Mono,monospace', fontSize: '0.62rem', fontWeight: 500, color: '#22C55E' }}>Live Visitors</span>
            </div>
            <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#fff', letterSpacing: '-0.5px', lineHeight: 1 }}>{d ? fmt(d.overview.liveVisitors) : '—'}</div>
            <div style={{ fontFamily: 'JetBrains Mono,monospace', fontSize: '0.6rem', color: '#4A6A8A', marginTop: 2 }}>active in last 30 min</div>
          </div>

          {/* User row */}
          <div style={{ padding: '14px 18px', borderTop: '1px solid rgba(255,255,255,0.07)', display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 32, height: 32, borderRadius: 8, background: 'linear-gradient(135deg,#00A896,#00D4B8)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 700, color: '#080D14', flexShrink: 0 }}>AD</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#fff' }}>Admin</div>
              <div style={{ fontFamily: 'JetBrains Mono,monospace', fontSize: '0.6rem', color: '#4A6A8A' }}>Project Manager</div>
            </div>
            <button
              onClick={async () => { await fetch('/api/admin/auth/logout', { method: 'POST' }); window.location.href = '/admin/login'; }}
              style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 6, cursor: 'pointer', color: 'rgba(255,255,255,0.3)', fontSize: '0.68rem', padding: '4px 8px', fontFamily: 'JetBrains Mono,monospace' }}
            >out</button>
          </div>
        </div>

        {/* ═══ MAIN ════════════════════════════════════════════════ */}
        <div className="pa-main">

          {/* Topbar */}
          <div style={{ background: '#0D1520', borderBottom: '1px solid rgba(255,255,255,0.07)', padding: '0 28px', height: 56, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <div style={{ fontSize: '1rem', fontWeight: 700, color: '#fff' }}>{TITLES[section]}</div>
              <div style={{ display: 'flex', alignItems: 'center', background: '#111C2B', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 8, overflow: 'hidden' }}>
                {RANGES.map(r => (
                  <button key={r.id} className={`dr-btn${range === r.id ? ' active' : ''}`} onClick={() => setRange(r.id)}>{r.label}</button>
                ))}
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontFamily: 'JetBrains Mono,monospace', fontSize: '0.62rem', color: '#4A6A8A' }}>Updated {updated}</span>
              <button className="top-btn" onClick={fetchData} disabled={loading}>{loading ? '⟳ Loading…' : '↻ Refresh'}</button>
              <button className="top-btn accent" onClick={csv[section]}>⬇ Export CSV</button>
            </div>
          </div>

          {/* Content */}
          <div className="pa-content">
            {loading && !d ? (
              <div style={{ textAlign: 'center', padding: 80, color: '#4A6A8A', fontFamily: 'JetBrains Mono,monospace', fontSize: '0.9rem' }}>⟳ Loading analytics…</div>
            ) : !d ? null : (
              <>
                {/* ══════════════════════════════════════════
                    OVERVIEW
                ══════════════════════════════════════════ */}
                {section === 'overview' && (
                  <div>
                    <div className="kpi-row-5">
                      <KPICard label="Total Views"      value={fmt(d.overview.totalViews)}       accent="teal"  change={rdTrend} spkRef={spk0} />
                      <KPICard label="Active Vendors"   value={fmt(d.overview.activeVendors)}    accent="green" change={vnTrend} spkRef={spk1} />
                      <KPICard label="Monthly Revenue"  value={`$${d.overview.mrr}`}             accent="amber"                 spkRef={spk2} />
                      <KPICard label="Active Deals"     value={fmt(d.overview.activeDeals)}      accent="blue"                  spkRef={spk3} />
                      <KPICard label="Redemption Rate"  value={rdRate}                           accent="red"                   spkRef={spk4} />
                    </div>

                    <div className="cr-3">
                      <ChartCard title="Site Traffic — Redemptions &amp; Sign-Ups" sub="Daily over selected period" right={<Legend items={[{ color: '#00D4B8', label: 'Redemptions' }, { color: '#FFB800', label: 'Sign-Ups' }]} />}>
                        <canvas ref={ovLine} style={{ width: '100%', height: 160, display: 'block' }} />
                      </ChartCard>

                      <ChartCard title="Redemption Method" sub="QR vs Link">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 20, padding: '8px 0' }}>
                          <canvas ref={ovDonut1} style={{ width: 110, height: 110, display: 'block', flexShrink: 0 }} />
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                            {([['QR Scan', '#00D4B8', d.redemptions.byMethod.qr], ['Link Click', '#FFB800', d.redemptions.byMethod.link]] as [string, string, number][]).map(([l, c, v]) => (
                              <div key={l} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.78rem', color: '#C8D8E8' }}>
                                <div style={{ width: 10, height: 10, borderRadius: 2, background: c, flexShrink: 0 }} />
                                {l}
                                <div style={{ marginLeft: 'auto', fontFamily: 'JetBrains Mono,monospace', fontSize: '0.72rem', fontWeight: 600, color: '#fff' }}>{fmt(v)}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </ChartCard>

                      <ChartCard title="Revenue by Tier" sub="This month">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 20, padding: '8px 0' }}>
                          <canvas ref={ovDonut2} style={{ width: 110, height: 110, display: 'block', flexShrink: 0 }} />
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                            {([['Premium ($20)', '#FFB800', d.revenue.tierCounts.premium * 20], ['Basic ($10)', '#00D4B8', d.revenue.tierCounts.basic * 10], ['Free', '#4A6A8A', 0]] as [string, string, number][]).map(([l, c, v]) => (
                              <div key={l} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.78rem', color: '#C8D8E8' }}>
                                <div style={{ width: 10, height: 10, borderRadius: 2, background: c, flexShrink: 0 }} />
                                {l}
                                <div style={{ marginLeft: 'auto', fontFamily: 'JetBrains Mono,monospace', fontSize: '0.72rem', fontWeight: 600, color: '#fff' }}>${v}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </ChartCard>
                    </div>

                    <div className="cr-2">
                      <ChartCard title="Top 5 Deals This Period" meta="by redemptions" noPad>
                        <table className="data-table">
                          <thead><tr><th>#</th><th>Deal</th><th>Vendor</th><th>Views</th><th>Redemptions</th><th>CTR</th></tr></thead>
                          <tbody>
                            {d.deals.topDeals.slice(0, 5).map((deal, i) => (
                              <tr key={deal.id}>
                                <td style={{ color: i === 0 ? '#FFB800' : '#4A6A8A', fontWeight: 700, fontFamily: 'JetBrains Mono,monospace' }}>{String(i + 1).padStart(2, '0')}</td>
                                <td><strong style={{ color: '#fff' }}>{deal.title}</strong></td>
                                <td>{deal.vendor}</td>
                                <td style={{ fontFamily: 'JetBrains Mono,monospace' }}>{deal.views.toLocaleString()}</td>
                                <td style={{ fontFamily: 'JetBrains Mono,monospace' }}>{deal.redemptions}</td>
                                <td><Pill label={deal.ctr} color={parseFloat(deal.ctr) >= 12 ? 'green' : parseFloat(deal.ctr) >= 9 ? 'teal' : 'amber'} /></td>
                              </tr>
                            ))}
                            {d.deals.topDeals.length === 0 && <tr><td colSpan={6} style={{ textAlign: 'center', color: '#4A6A8A', fontFamily: 'JetBrains Mono,monospace', padding: '20px 0' }}>No deals yet.</td></tr>}
                          </tbody>
                        </table>
                      </ChartCard>

                      <ChartCard title="Live Activity Feed" meta={<span style={{ color: '#22C55E' }}>● Streaming</span>} noPad>
                        <div style={{ padding: '0 20px 16px' }}>
                          {d.activity.slice(0, 6).map((item, i) => (
                            <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '11px 0', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                              <div style={{ width: 30, height: 30, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.85rem', flexShrink: 0, background: ACT_BG[item.type] ?? 'rgba(255,255,255,0.05)', marginTop: 1 }}>{item.icon}</div>
                              <div style={{ flex: 1 }}>
                                <div style={{ fontSize: '0.78rem', color: '#C8D8E8', lineHeight: 1.5 }}><strong style={{ color: '#fff' }}>{item.sub}</strong> {item.label}</div>
                              </div>
                              <div style={{ fontFamily: 'JetBrains Mono,monospace', fontSize: '0.62rem', color: '#4A6A8A', whiteSpace: 'nowrap', marginLeft: 'auto', paddingLeft: 12, marginTop: 2 }}>{fmtDate(item.time)}</div>
                            </div>
                          ))}
                          {d.activity.length === 0 && <div style={{ color: '#4A6A8A', fontFamily: 'JetBrains Mono,monospace', padding: '20px 0', textAlign: 'center', fontSize: '0.75rem' }}>No recent activity.</div>}
                        </div>
                      </ChartCard>
                    </div>
                  </div>
                )}

                {/* ══════════════════════════════════════════
                    TRAFFIC
                ══════════════════════════════════════════ */}
                {section === 'traffic' && (
                  <div>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 20 }}>
                      <div>
                        <div style={{ fontSize: '1.15rem', fontWeight: 700, color: '#fff' }}>User Traffic Report</div>
                        <div style={{ fontFamily: 'JetBrains Mono,monospace', fontSize: '0.65rem', color: '#4A6A8A', marginTop: 3 }}>Redemptions, vendor sign-ups, bounce rate, session duration</div>
                      </div>
                    </div>

                    <div className="kpi-row-4">
                      <KPICard label="Total Page Visits"  value={fmt(d.overview.totalVisits)}                                       accent="blue"  />
                      <KPICard label="Live Visitors"      value={fmt(d.overview.liveVisitors)}                                      accent="green" />
                      <KPICard label="Total Redemptions"  value={fmt(d.redemptions.total)}                                          accent="teal"  change={rdTrend} />
                      <KPICard label="QR Redemptions"     value={fmt(d.redemptions.byMethod.qr)}                                    accent="amber" />
                    </div>

                    <div className="cr-1">
                      <ChartCard title="Site Visits vs Redemptions vs Vendor Sign-Ups" sub={`${range} trend`} right={<Legend items={[{ color: '#00D4B8', label: 'Redemptions' }, { color: '#3B82F6', label: 'Page Visits' }, { color: '#FFB800', label: 'New Sign-Ups' }]} />}>
                        <canvas ref={trLine} style={{ width: '100%', height: 180, display: 'block' }} />
                      </ChartCard>
                    </div>

                    <div className="cr-2">
                      <ChartCard title="Top Categories by Deals" meta="by deal count" noPad>
                        <table className="data-table">
                          <thead><tr><th>Category</th><th>Deals</th><th>Redemptions</th><th>Share</th></tr></thead>
                          <tbody>
                            {Object.entries(d.deals.byCategory).sort((a, b) => b[1] - a[1]).map(([cat, cnt]) => {
                              const share = Math.round((cnt / Math.max(d.deals.totalAll, 1)) * 100);
                              const estR  = Math.round(d.redemptions.total * cnt / Math.max(d.deals.totalAll, 1));
                              return (
                                <tr key={cat}>
                                  <td><strong style={{ color: '#fff', textTransform: 'capitalize' }}>{cat}</strong></td>
                                  <td style={{ fontFamily: 'JetBrains Mono,monospace' }}>{cnt}</td>
                                  <td style={{ fontFamily: 'JetBrains Mono,monospace' }}>{estR}</td>
                                  <td>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                      <div style={{ flex: 1, height: 5, background: 'rgba(255,255,255,0.06)', borderRadius: 99, overflow: 'hidden' }}>
                                        <div style={{ height: '100%', borderRadius: 99, background: '#00D4B8', width: `${share}%` }} />
                                      </div>
                                      <span style={{ fontFamily: 'JetBrains Mono,monospace', fontSize: '0.72rem', color: '#4A6A8A', width: 32, textAlign: 'right' }}>{share}%</span>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </ChartCard>

                      <ChartCard title="Hourly Redemption Heatmap" sub="Average redemptions per hour of day">
                        <div ref={trHeat} style={{ display: 'grid', gridTemplateColumns: 'repeat(24,1fr)', gap: 3, marginBottom: 8 }} />
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          {['12am', '3am', '6am', '9am', '12pm', '3pm', '6pm', '9pm', ''].map((l, i) => (
                            <span key={i} style={{ fontFamily: 'JetBrains Mono,monospace', fontSize: '0.52rem', color: '#4A6A8A' }}>{l}</span>
                          ))}
                        </div>
                      </ChartCard>
                    </div>
                  </div>
                )}

                {/* ══════════════════════════════════════════
                    REVENUE
                ══════════════════════════════════════════ */}
                {section === 'revenue' && (
                  <div>
                    <div style={{ marginBottom: 20 }}>
                      <div style={{ fontSize: '1.15rem', fontWeight: 700, color: '#fff' }}>Revenue &amp; Sales Report</div>
                      <div style={{ fontFamily: 'JetBrains Mono,monospace', fontSize: '0.65rem', color: '#4A6A8A', marginTop: 3 }}>MRR, subscriptions, conversion funnel</div>
                    </div>

                    <div className="kpi-row-4">
                      <KPICard label="Monthly Recurring Revenue" value={`$${d.revenue.mrr}`}                                                                        accent="green" />
                      <KPICard label="Paid Subscribers"          value={fmt((d.revenue.tierCounts.basic ?? 0) + (d.revenue.tierCounts.premium ?? 0))}               accent="amber" />
                      <KPICard label="Avg Revenue / Vendor"      value={avgRev}                                                                                     accent="teal" />
                      <KPICard label="Monthly Churn Rate"        value="—"                                                                                          accent="red" />
                    </div>

                    <div className="cr-2">
                      <ChartCard title="Revenue by Tier" sub="Breakdown by subscription plan">
                        <canvas ref={rvBar1} style={{ width: '100%', height: 180, display: 'block' }} />
                      </ChartCard>
                      <ChartCard title="Vendor Count by Tier" sub="Subscription breakdown">
                        <canvas ref={rvBar2} style={{ width: '100%', height: 180, display: 'block' }} />
                      </ChartCard>
                    </div>

                    <div className="cr-2">
                      <ChartCard title="Vendor Conversion Funnel" sub="Free → Basic → Premium">
                        <div>
                          {[
                            { label: 'Signed Up (Total)',       count: d.vendors.total,                                                          color: '#00D4B8' },
                            { label: 'Generated First Deal',    count: d.vendors.active,                                                         color: '#3B82F6' },
                            { label: 'Active (Posted ≥1 Deal)', count: d.vendors.active,                                                         color: '#FFB800' },
                            { label: 'Upgraded to Basic ($10)', count: d.revenue.tierCounts.basic ?? 0,                                          color: '#22C55E' },
                            { label: 'Upgraded to Premium ($20)',count: d.revenue.tierCounts.premium ?? 0,                                       color: '#FF4D6D' },
                          ].map((step, i) => {
                            const pct = d.vendors.total > 0 ? Math.max((step.count / d.vendors.total) * 100, step.count > 0 ? 8 : 0) : 0;
                            return (
                              <div key={i} style={{ marginBottom: 10 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: '#C8D8E8', marginBottom: 5 }}>
                                  <span>{step.label}</span>
                                  <span style={{ fontFamily: 'JetBrains Mono,monospace', fontSize: '0.7rem', color: '#4A6A8A' }}>{step.count} vendors</span>
                                </div>
                                <div className="funnel-bar" style={{ background: step.color, width: `${pct}%` }}>{step.count}</div>
                              </div>
                            );
                          })}
                        </div>
                      </ChartCard>

                      <ChartCard title="Recent Transactions" meta="last payments" noPad>
                        <table className="data-table">
                          <thead><tr><th>Vendor</th><th>Plan</th><th>Amount</th><th>Status</th></tr></thead>
                          <tbody>
                            {d.vendors.list.filter(v => v.tier !== 'free').slice(0, 8).map(v => (
                              <tr key={v.id}>
                                <td><strong style={{ color: '#fff' }}>{v.name}</strong></td>
                                <td><Pill label={v.tier} color={v.tier === 'premium' ? 'amber' : 'teal'} /></td>
                                <td style={{ fontFamily: 'JetBrains Mono,monospace', color: '#22C55E', fontWeight: 600 }}>${v.tier === 'premium' ? '20.00' : '10.00'}</td>
                                <td><Pill label="paid" color="green" /></td>
                              </tr>
                            ))}
                            {d.vendors.list.filter(v => v.tier !== 'free').length === 0 && <tr><td colSpan={4} style={{ textAlign: 'center', color: '#4A6A8A', fontFamily: 'JetBrains Mono,monospace', padding: '20px 0' }}>No paid vendors yet.</td></tr>}
                          </tbody>
                        </table>
                      </ChartCard>
                    </div>
                  </div>
                )}

                {/* ══════════════════════════════════════════
                    DEALS
                ══════════════════════════════════════════ */}
                {section === 'deals' && (
                  <div>
                    <div style={{ marginBottom: 20 }}>
                      <div style={{ fontSize: '1.15rem', fontWeight: 700, color: '#fff' }}>Deal Performance Report</div>
                      <div style={{ fontFamily: 'JetBrains Mono,monospace', fontSize: '0.65rem', color: '#4A6A8A', marginTop: 3 }}>Impressions, clicks, CTR, and top-performing deals by category</div>
                    </div>

                    <div className="kpi-row-4">
                      <KPICard label="Active Deals"       value={fmt(d.deals.totalActive)}           accent="blue" />
                      <KPICard label="Total Impressions"  value={fmt(d.overview.totalViews)}          accent="teal"  change={rdTrend} />
                      <KPICard label="Avg CTR"            value={rdRate}                             accent="amber" />
                      <KPICard label="Total Redemptions"  value={fmt(d.overview.totalRedemptions)}   accent="green" />
                    </div>

                    <div className="cr-2">
                      <ChartCard title="Impressions vs Clicks" sub="Daily over selected period" right={<Legend items={[{ color: '#00D4B8', label: 'Impressions' }, { color: '#FFB800', label: 'Clicks' }]} />}>
                        <canvas ref={dlLine} style={{ width: '100%', height: 180, display: 'block' }} />
                      </ChartCard>
                      <ChartCard title="Deals by Category" sub="Active count + CTR">
                        <canvas ref={dlCat} style={{ width: '100%', height: 180, display: 'block' }} />
                      </ChartCard>
                    </div>

                    <div className="cr-1">
                      <ChartCard title="All Deals Performance Table" meta="sorted by redemptions" noPad>
                        <table className="data-table">
                          <thead><tr><th>#</th><th>Deal</th><th>Vendor</th><th>Category</th><th>Impressions</th><th>Clicks</th><th>CTR</th><th>Redemptions</th><th>Status</th></tr></thead>
                          <tbody>
                            {d.deals.topDeals.map((deal, i) => (
                              <tr key={deal.id}>
                                <td style={{ color: '#4A6A8A', fontFamily: 'JetBrains Mono,monospace' }}>{String(i + 1).padStart(2, '0')}</td>
                                <td><strong style={{ color: '#fff' }}>{deal.title}</strong></td>
                                <td>{deal.vendor}</td>
                                <td><Pill label={deal.category ?? '—'} color="teal" /></td>
                                <td style={{ fontFamily: 'JetBrains Mono,monospace' }}>{deal.views.toLocaleString()}</td>
                                <td style={{ fontFamily: 'JetBrains Mono,monospace' }}>{deal.redemptions}</td>
                                <td><Pill label={deal.ctr} color={parseFloat(deal.ctr) >= 12 ? 'green' : parseFloat(deal.ctr) >= 9 ? 'teal' : 'amber'} /></td>
                                <td><strong style={{ color: '#fff', fontFamily: 'JetBrains Mono,monospace' }}>{deal.redemptions}</strong></td>
                                <td><Pill label={deal.isActive ? 'active' : 'paused'} color={deal.isActive ? 'green' : 'amber'} /></td>
                              </tr>
                            ))}
                            {d.deals.topDeals.length === 0 && <tr><td colSpan={9} style={{ textAlign: 'center', color: '#4A6A8A', fontFamily: 'JetBrains Mono,monospace', padding: '20px 0' }}>No deals yet.</td></tr>}
                          </tbody>
                        </table>
                      </ChartCard>
                    </div>
                  </div>
                )}

                {/* ══════════════════════════════════════════
                    VENDORS
                ══════════════════════════════════════════ */}
                {section === 'vendors' && (
                  <div>
                    <div style={{ marginBottom: 20 }}>
                      <div style={{ fontSize: '1.15rem', fontWeight: 700, color: '#fff' }}>Vendor Report</div>
                      <div style={{ fontFamily: 'JetBrains Mono,monospace', fontSize: '0.65rem', color: '#4A6A8A', marginTop: 3 }}>Sign-ups, activity, platform, churn</div>
                    </div>

                    <div className="kpi-row-4">
                      <KPICard label="Total Vendors"      value={fmt(d.vendors.total)}                                            accent="green" change={vnTrend} />
                      <KPICard label="Active This Month"  value={fmt(d.vendors.active)}                                           accent="teal" />
                      <KPICard label="New This Month"     value={fmt(d.traffic.vendorSignupsByDay.reduce((s, v) => s + v, 0))}   accent="amber" />
                      <KPICard label="Churned This Month" value="—"                                                              accent="red" />
                    </div>

                    <div className="cr-2">
                      <ChartCard title="Vendor Sign-Ups" sub="New vendors over selected period">
                        <canvas ref={vnBar} style={{ width: '100%', height: 180, display: 'block' }} />
                      </ChartCard>

                      <ChartCard title="Vendors by Tier">
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                          {[
                            { label: 'Premium ($20/mo)', val: d.vendors.tierCounts.premium ?? 0, color: '#FFB800' },
                            { label: 'Basic ($10/mo)',   val: d.vendors.tierCounts.basic ?? 0,   color: '#00D4B8' },
                            { label: 'Free',             val: d.vendors.tierCounts.free ?? 0,    color: '#4A6A8A' },
                          ].map(row => (
                            <div key={row.label}>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 }}>
                                <span style={{ fontSize: '0.78rem', color: '#C8D8E8' }}>{row.label}</span>
                                <span style={{ fontWeight: 700, color: '#fff', fontSize: '0.85rem', fontFamily: 'JetBrains Mono,monospace' }}>
                                  {row.val} <span style={{ color: '#4A6A8A', fontSize: '0.72rem', fontWeight: 400 }}>({d.vendors.total > 0 ? ((row.val / d.vendors.total) * 100).toFixed(1) : 0}%)</span>
                                </span>
                              </div>
                              <div className="ms-bar"><div className="ms-fill" style={{ width: d.vendors.total > 0 ? `${(row.val / d.vendors.total) * 100}%` : '0%', background: row.color }} /></div>
                            </div>
                          ))}
                        </div>
                      </ChartCard>
                    </div>

                    <div className="cr-1">
                      {(() => {
                        const categories = Array.from(new Set(d.vendors.list.map(v => v.category || 'other').filter(Boolean))).sort();
                        const filteredVendors = vendorCategoryFilter === 'all'
                          ? d.vendors.list
                          : d.vendors.list.filter(v => (v.category || 'other') === vendorCategoryFilter);
                        return (
                          <ChartCard
                            title="Vendor Roster"
                            noPad
                            right={
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <span style={{ fontFamily: 'JetBrains Mono,monospace', fontSize: '0.62rem', color: '#4A6A8A' }}>
                                  {filteredVendors.length} of {d.vendors.list.length}
                                </span>
                                <select
                                  value={vendorCategoryFilter}
                                  onChange={e => setVendorCategoryFilter(e.target.value)}
                                  style={{
                                    background: '#111C2B',
                                    border: '1px solid rgba(255,255,255,0.1)',
                                    borderRadius: 6,
                                    color: '#C8D8E8',
                                    fontFamily: 'JetBrains Mono,monospace',
                                    fontSize: '0.7rem',
                                    padding: '5px 8px',
                                    cursor: 'pointer',
                                  }}
                                >
                                  <option value="all">All Categories</option>
                                  {categories.map(cat => (
                                    <option key={cat} value={cat}>{cat}</option>
                                  ))}
                                </select>
                              </div>
                            }
                          >
                            <table className="data-table">
                              <thead><tr><th>Vendor</th><th>Category</th><th>Plan</th><th>Deals</th><th>Redemptions</th><th>Revenue</th><th>Joined</th><th>Status</th></tr></thead>
                              <tbody>
                                {filteredVendors.map(v => (
                                  <tr key={v.id}>
                                    <td><strong style={{ color: '#fff' }}>{v.name}</strong></td>
                                    <td><Pill label={v.category || 'other'} color="blue" /></td>
                                    <td><Pill label={v.tier} color={v.tier === 'premium' ? 'amber' : v.tier === 'basic' ? 'teal' : 'blue'} /></td>
                                    <td style={{ fontFamily: 'JetBrains Mono,monospace' }}>{v.deals}</td>
                                    <td style={{ fontFamily: 'JetBrains Mono,monospace' }}>{v.redemptions}</td>
                                    <td style={{ color: '#22C55E', fontFamily: 'JetBrains Mono,monospace', fontWeight: 600 }}>${v.tier === 'premium' ? 20 : v.tier === 'basic' ? 10 : 0}/mo</td>
                                    <td style={{ fontFamily: 'JetBrains Mono,monospace', fontSize: '0.72rem', color: '#4A6A8A' }}>{new Date(v.joinedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</td>
                                    <td><Pill label={v.active ? 'active' : 'inactive'} color={v.active ? 'green' : 'red'} /></td>
                                  </tr>
                                ))}
                                {filteredVendors.length === 0 && (
                                  <tr><td colSpan={8} style={{ textAlign: 'center', color: '#4A6A8A', fontFamily: 'JetBrains Mono,monospace', padding: '30px 0' }}>No vendors in this category.</td></tr>
                                )}
                              </tbody>
                            </table>
                          </ChartCard>
                        );
                      })()}
                    </div>

                    <VendorCategoryManager />
                  </div>
                )}

                {/* ══════════════════════════════════════════
                    REDEMPTIONS
                ══════════════════════════════════════════ */}
                {section === 'redemptions' && (
                  <div>
                    <div style={{ marginBottom: 20 }}>
                      <div style={{ fontSize: '1.15rem', fontWeight: 700, color: '#fff' }}>Coupon Redemptions Report</div>
                      <div style={{ fontFamily: 'JetBrains Mono,monospace', fontSize: '0.65rem', color: '#4A6A8A', marginTop: 3 }}>QR scans, code entries, by time of day, by category</div>
                    </div>

                    <div className="kpi-row-4">
                      <KPICard label="Total Redemptions"    value={fmt(d.redemptions.total)}         accent="teal"  change={rdTrend} />
                      <KPICard label="QR Scan Redemptions"  value={fmt(d.redemptions.byMethod.qr)}   accent="blue" />
                      <KPICard label="Code Entry"           value={fmt(d.redemptions.byMethod.link)} accent="amber" />
                      <KPICard label="Etsy Click-Throughs"  value="—"                               accent="green" />
                    </div>

                    <div className="cr-2">
                      <ChartCard title="Redemptions Over Time" sub="Daily QR + code redemptions" right={<Legend items={[{ color: '#00D4B8', label: 'QR Scans' }, { color: '#3B82F6', label: 'Code Entry' }]} />}>
                        <canvas ref={rdLine} style={{ width: '100%', height: 180, display: 'block' }} />
                      </ChartCard>
                      <ChartCard title="Redemptions by Category">
                        <canvas ref={rdCat} style={{ width: '100%', height: 180, display: 'block' }} />
                      </ChartCard>
                    </div>

                    <div className="cr-1">
                      <ChartCard title="Redemptions by Hour of Day" sub="Average per hour — shows peak deal redemption windows">
                        <canvas ref={rdHour} style={{ width: '100%', height: 140, display: 'block' }} />
                      </ChartCard>
                    </div>
                  </div>
                )}

                {/* ══════════════════════════════════════════
                    ACTIVITY LOG
                ══════════════════════════════════════════ */}
                {section === 'activity' && (
                  <div>
                    <div style={{ marginBottom: 20 }}>
                      <div style={{ fontSize: '1.15rem', fontWeight: 700, color: '#fff' }}>Activity Log</div>
                      <div style={{ fontFamily: 'JetBrains Mono,monospace', fontSize: '0.65rem', color: '#4A6A8A', marginTop: 3 }}>All platform events — vendor sign-ups, deal posts, redemptions</div>
                    </div>
                    <div style={{ background: '#0D1520', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 12, overflow: 'hidden' }}>
                      <table className="data-table">
                        <thead><tr><th>Time</th><th>Event</th><th>Entity</th><th>Detail</th><th>Type</th></tr></thead>
                        <tbody>
                          {d.activity.map((item, i) => (
                            <tr key={i}>
                              <td style={{ fontFamily: 'JetBrains Mono,monospace', fontSize: '0.7rem', color: '#4A6A8A' }}>{fmtDate(item.time)}</td>
                              <td><Pill label={item.type.replace('_', ' ')} color={ACT_PILL[item.type] ?? 'blue'} /></td>
                              <td><strong style={{ color: '#fff' }}>{item.sub}</strong></td>
                              <td style={{ color: '#4A6A8A', fontSize: '0.76rem' }}>{item.label}</td>
                              <td><span style={{ fontSize: '1.1rem' }}>{item.icon}</span></td>
                            </tr>
                          ))}
                          {d.activity.length === 0 && (
                            <tr><td colSpan={5} style={{ textAlign: 'center', color: '#4A6A8A', fontFamily: 'JetBrains Mono,monospace', padding: '30px 0' }}>No activity in this period.</td></tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* ══ FOUNDERS — outside analytics guard (no ReportData needed) ══ */}
            {section === 'founders' && (() => {
              const total    = founders.length;
              const pending  = founders.filter(f => f.status === 'pending').length;
              const approved = founders.filter(f => f.status === 'approved').length;
              const rejected = founders.filter(f => f.status === 'declined').length;
              const STATUS_COLOR: Record<string, PillColor> = { pending: 'amber', approved: 'green', declined: 'red' };
              return (
                <div>
                  <div style={{ marginBottom: 20 }}>
                    <div style={{ fontSize: '1.15rem', fontWeight: 700, color: '#fff' }}>Founding Vendor Applications</div>
                    <div style={{ fontFamily: 'JetBrains Mono,monospace', fontSize: '0.65rem', color: '#4A6A8A', marginTop: 3 }}>
                      Review applications and update status — approved shops appear on the public founders wall
                    </div>
                  </div>

                  <div className="kpi-row-4" style={{ marginBottom: 20 }}>
                    <KPICard label="Total Applications" value={String(total)}    accent="blue" />
                    <KPICard label="Pending Review"     value={String(pending)}  accent="amber" />
                    <KPICard label="Approved"           value={String(approved)} accent="green" />
                    <KPICard label="Declined"           value={String(rejected)} accent="red" />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
                    <button className="top-btn" onClick={fetchFounders} disabled={foundersLoading}>
                      {foundersLoading ? '⟳ Loading…' : '↻ Refresh'}
                    </button>
                  </div>

                  {foundersError && (
                    <div style={{ padding: '12px 16px', background: 'rgba(255,77,109,0.1)', border: '1px solid rgba(255,77,109,0.3)', borderRadius: 8, color: '#FF4D6D', fontFamily: 'JetBrains Mono,monospace', fontSize: '0.75rem', marginBottom: 16 }}>
                      ⚠ {foundersError}
                    </div>
                  )}

                  <div style={{ background: '#0D1520', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 12, overflow: 'hidden' }}>
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Shop</th>
                          <th>Email</th>
                          <th>Description</th>
                          <th>Status</th>
                          <th>Applied</th>
                          <th>Update Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {foundersLoading && founders.length === 0 && (
                          <tr><td colSpan={7} style={{ textAlign: 'center', color: '#4A6A8A', fontFamily: 'JetBrains Mono,monospace', padding: '30px 0' }}>⟳ Loading applications…</td></tr>
                        )}
                        {!foundersLoading && founders.length === 0 && (
                          <tr><td colSpan={7} style={{ textAlign: 'center', color: '#4A6A8A', fontFamily: 'JetBrains Mono,monospace', padding: '30px 0' }}>No applications yet.</td></tr>
                        )}
                        {founders.map(f => (
                          <tr key={f.id}>
                            <td><strong style={{ color: '#fff' }}>{f.name}</strong></td>
                            <td>
                              <div style={{ fontWeight: 600, color: '#fff', fontSize: '0.8rem' }}>{f.shop_name}</div>
                              {f.shop_url && (
                                <a href={f.shop_url} target="_blank" rel="noopener noreferrer" style={{ fontFamily: 'JetBrains Mono,monospace', fontSize: '0.62rem', color: '#4A6A8A', textDecoration: 'none' }}>
                                  {f.shop_url.replace(/^https?:\/\//, '')}
                                </a>
                              )}
                            </td>
                            <td style={{ fontFamily: 'JetBrains Mono,monospace', fontSize: '0.72rem', color: '#4A6A8A' }}>{f.email}</td>
                            <td style={{ fontSize: '0.76rem', color: '#C8D8E8', maxWidth: 260 }}>
                              <span title={f.description ?? ''}>
                                {f.description ? (f.description.length > 80 ? f.description.slice(0, 80) + '…' : f.description) : '—'}
                              </span>
                            </td>
                            <td><Pill label={f.status} color={STATUS_COLOR[f.status] ?? 'blue'} /></td>
                            <td style={{ fontFamily: 'JetBrains Mono,monospace', fontSize: '0.68rem', color: '#4A6A8A', whiteSpace: 'nowrap' }}>
                              {new Date(f.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                            </td>
                            <td>
                              <select
                                value={f.status}
                                disabled={updatingId === f.id}
                                onChange={e => updateFounderStatus(f.id, e.target.value)}
                                style={{
                                  background: '#111C2B',
                                  border: '1px solid rgba(255,255,255,0.1)',
                                  borderRadius: 6,
                                  color: '#C8D8E8',
                                  fontFamily: 'JetBrains Mono,monospace',
                                  fontSize: '0.7rem',
                                  padding: '5px 8px',
                                  cursor: updatingId === f.id ? 'wait' : 'pointer',
                                  opacity: updatingId === f.id ? 0.5 : 1,
                                }}
                              >
                                <option value="pending">pending</option>
                                <option value="approved">approved</option>
                                <option value="declined">declined</option>
                              </select>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}

            {/* ══ EMAIL AUTOMATION ══ */}
            {section === 'email' && (
              <div style={{ padding: '28px 32px' }}>
                <EmailAutomation />
              </div>
            )}
          </div>
        </div>
      </div>
  );
}
