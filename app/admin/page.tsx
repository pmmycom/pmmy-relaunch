'use client';

import { useState, useEffect, useRef, useCallback } from 'react';

// ─── Types ─────────────────────────────────────────────────────────
interface ReportData {
  range: string;
  generatedAt: string;
  overview: {
    activeVendors: number; activeDeals: number;
    totalViews: number; totalRedemptions: number;
    mrr: number; tierCounts: { free: number; basic: number; premium: number };
  };
  traffic: { labels: string[]; redemptionsByDay: number[]; vendorSignupsByDay: number[] };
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
    list: { id: string; name: string; tier: string; deals: number; redemptions: number; joinedAt: string; active: boolean }[];
    total: number; active: number; tierCounts: Record<string, number>;
  };
  redemptions: {
    total: number; byHour: number[]; byMethod: { qr: number; link: number };
    labels: string[]; byDay: number[]; recent: { id: string; method: string; dealId: string; time: string }[];
  };
  activity: { type: string; time: string; label: string; sub: string; icon: string }[];
}

type Section = 'overview' | 'traffic' | 'revenue' | 'deals' | 'vendors' | 'redemptions' | 'activity';


const SECTION_TITLES: Record<Section, string> = {
  overview: 'Platform Overview', traffic: 'User Traffic', revenue: 'Revenue & Sales',
  deals: 'Deal Performance', vendors: 'Vendors', redemptions: 'Redemptions', activity: 'Activity Log',
};

const NAV_ITEMS: { id: Section; icon: string; label: string }[] = [
  { id: 'overview',    icon: '◈', label: 'Overview' },
  { id: 'traffic',     icon: '📊', label: 'User Traffic' },
  { id: 'revenue',     icon: '💰', label: 'Revenue & Sales' },
  { id: 'deals',       icon: '🏷️', label: 'Deal Performance' },
  { id: 'vendors',     icon: '🏪', label: 'Vendors' },
  { id: 'redemptions', icon: '🎫', label: 'Redemptions' },
  { id: 'activity',    icon: '📋', label: 'Activity Log' },
];

const RANGES = [
  { id: '7d', label: '7 Days' },
  { id: '30d', label: '30 Days' },
  { id: '90d', label: '90 Days' },
  { id: '1y', label: '1 Year' },
];

// ─── Chart helpers (canvas) ────────────────────────────────────────
function drawBar(canvas: HTMLCanvasElement, data: number[], color = '#00D4B8') {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width = canvas.offsetWidth || 400;
  const h = canvas.height = canvas.offsetHeight || 120;
  ctx.clearRect(0, 0, w, h);
  if (!data.length) return;
  const max = Math.max(...data, 1);
  const bw = (w / data.length) * 0.7;
  const gap = (w / data.length) * 0.3;
  data.forEach((v, i) => {
    const bh = (v / max) * (h - 8);
    const x = i * (w / data.length) + gap / 2;
    const y = h - bh;
    ctx.fillStyle = v === Math.max(...data) ? '#00D4B8' : color + '99';
    ctx.beginPath();
    ctx.roundRect(x, y, bw, bh, 3);
    ctx.fill();
  });
}

function drawLine(canvas: HTMLCanvasElement, datasets: { data: number[]; color: string }[], labels: string[]) {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width = canvas.offsetWidth || 600;
  const h = canvas.height = canvas.offsetHeight || 160;
  ctx.clearRect(0, 0, w, h);
  if (!labels.length) return;
  const allVals = datasets.flatMap(d => d.data);
  const max = Math.max(...allVals, 1);
  const pad = { t: 12, b: 24, l: 8, r: 8 };
  const innerW = w - pad.l - pad.r;
  const innerH = h - pad.t - pad.b;

  // Grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  [0.25, 0.5, 0.75, 1].forEach(f => {
    const y = pad.t + innerH * (1 - f);
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(w - pad.r, y); ctx.stroke();
  });

  datasets.forEach(({ data, color }) => {
    if (!data.length) return;
    const pts = data.map((v, i) => ({
      x: pad.l + (i / (data.length - 1 || 1)) * innerW,
      y: pad.t + innerH * (1 - v / max),
    }));
    // Fill
    ctx.beginPath();
    ctx.moveTo(pts[0].x, h - pad.b);
    pts.forEach(p => ctx.lineTo(p.x, p.y));
    ctx.lineTo(pts[pts.length - 1].x, h - pad.b);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, pad.t, 0, h - pad.b);
    grad.addColorStop(0, color + '33');
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad; ctx.fill();
    // Line
    ctx.beginPath();
    ctx.strokeStyle = color; ctx.lineWidth = 2;
    pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.stroke();
  });

  // X-axis labels (sparse)
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.font = '9px JetBrains Mono, monospace';
  ctx.textAlign = 'center';
  const step = Math.ceil(labels.length / 8);
  labels.forEach((l, i) => {
    if (i % step === 0) {
      const x = pad.l + (i / (labels.length - 1 || 1)) * innerW;
      ctx.fillText(l, x, h - 4);
    }
  });
}

function drawDonut(canvas: HTMLCanvasElement, data: number[], colors: string[], labels: string[]) {
  const ctx = canvas.getContext('2d')!;
  const size = Math.min(canvas.offsetWidth || 110, 110);
  canvas.width = canvas.height = size;
  ctx.clearRect(0, 0, size, size);
  const cx = size / 2, cy = size / 2, r = size / 2 - 6, ir = r * 0.58;
  const total = data.reduce((s, v) => s + v, 0) || 1;
  let start = -Math.PI / 2;
  data.forEach((v, i) => {
    const angle = (v / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, start, start + angle);
    ctx.closePath();
    ctx.fillStyle = colors[i] || '#555';
    ctx.fill();
    start += angle;
  });
  ctx.beginPath();
  ctx.arc(cx, cy, ir, 0, Math.PI * 2);
  ctx.fillStyle = '#0D1520';
  ctx.fill();
  void labels; // labels rendered in HTML
}

// ─── CSV export helper ─────────────────────────────────────────────
function exportCSV(filename: string, rows: Record<string, string | number>[]) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const csv = [headers.join(','), ...rows.map(r => headers.map(h => `"${r[h] ?? ''}"`).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

// ─── Component ─────────────────────────────────────────────────────
export default function AdminDashboard() {
  const [section, setSection] = useState<Section>('overview');
  const [range, setRange]     = useState('30d');
  const [data, setData]       = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [lastUpdated, setLastUpdated] = useState('');

  const chartRefs = {
    trafficLine:   useRef<HTMLCanvasElement>(null),
    redeemBar:     useRef<HTMLCanvasElement>(null),
    hourBar:       useRef<HTMLCanvasElement>(null),
    tierDonut:     useRef<HTMLCanvasElement>(null),
    catBar:        useRef<HTMLCanvasElement>(null),
    methodDonut:   useRef<HTMLCanvasElement>(null),
    vendorBar:     useRef<HTMLCanvasElement>(null),
  };

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/reports?range=${range}`);
      if (res.status === 403) { window.location.href = '/admin/login'; return; }
      if (!res.ok) throw new Error('Failed to load');
      setData(await res.json());
      setLastUpdated(new Date().toLocaleTimeString());
      setError('');
    } catch {
      setError('Failed to load analytics data.');
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Draw charts after data loads
  useEffect(() => {
    if (!data) return;
    const t = setTimeout(() => drawCharts(section), 60);
    return () => clearTimeout(t);
  }, [data, section]);

  function drawCharts(sec: Section) {
    if (!data) return;
    if (sec === 'overview' || sec === 'traffic') {
      if (chartRefs.trafficLine.current) {
        drawLine(chartRefs.trafficLine.current,
          [{ data: data.traffic.redemptionsByDay, color: '#00D4B8' },
           { data: data.traffic.vendorSignupsByDay, color: '#FFB800' }],
          data.traffic.labels,
        );
      }
    }
    if (sec === 'overview' || sec === 'revenue') {
      if (chartRefs.tierDonut.current) {
        drawDonut(chartRefs.tierDonut.current,
          [data.overview.tierCounts.free, data.overview.tierCounts.basic, data.overview.tierCounts.premium],
          ['#4A6A8A', '#00D4B8', '#FFB800'],
          ['Free', 'Basic', 'Premium'],
        );
      }
    }
    if (sec === 'redemptions') {
      if (chartRefs.redeemBar.current) drawBar(chartRefs.redeemBar.current, data.redemptions.byDay);
      if (chartRefs.hourBar.current)   drawBar(chartRefs.hourBar.current, data.redemptions.byHour, '#3B82F6');
      if (chartRefs.methodDonut.current) {
        drawDonut(chartRefs.methodDonut.current,
          [data.redemptions.byMethod.qr, data.redemptions.byMethod.link],
          ['#00D4B8', '#FFB800'], ['QR', 'Link'],
        );
      }
    }
    if (sec === 'deals') {
      if (chartRefs.catBar.current) {
        const cats = Object.entries(data.deals.byCategory);
        drawBar(chartRefs.catBar.current, cats.map(c => c[1]));
      }
    }
    if (sec === 'vendors') {
      if (chartRefs.vendorBar.current) {
        drawBar(chartRefs.vendorBar.current, data.traffic.vendorSignupsByDay, '#FFB800');
      }
    }
  }

  const nav = (s: Section) => { setSection(s); setTimeout(() => drawCharts(s), 80); };

  if (error) return (
    <div style={{ minHeight:'100vh', background:'#080D14', display:'flex', alignItems:'center', justifyContent:'center', color:'#FF4D6D', fontFamily:'monospace', fontSize:'1rem', textAlign:'center', padding:24 }}>
      ⚠ {error}
    </div>
  );

  const d = data;

  const fmtNum  = (n: number) => n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
  const fmtDate = (s: string) => new Date(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

  // ─── Shared CSV exports per section ─────────────────────────────
  const csvExports: Record<Section, () => void> = {
    overview: () => exportCSV('overview.csv', [{ activeVendors: d?.overview.activeVendors ?? 0, activeDeals: d?.overview.activeDeals ?? 0, totalViews: d?.overview.totalViews ?? 0, totalRedemptions: d?.overview.totalRedemptions ?? 0, mrr: d?.overview.mrr ?? 0 }]),
    traffic: () => exportCSV('traffic.csv', (d?.traffic.labels ?? []).map((l, i) => ({ date: l, redemptions: d!.traffic.redemptionsByDay[i], vendor_signups: d!.traffic.vendorSignupsByDay[i] }))),
    revenue: () => exportCSV('revenue.csv', d?.revenue.tierBreakdown ?? []),
    deals: () => exportCSV('deals.csv', d?.deals.topDeals.map(x => ({ title: x.title, vendor: x.vendor, views: x.views, redemptions: x.redemptions, ctr: x.ctr, category: x.category ?? '', active: x.isActive ? 1 : 0 })) ?? []),
    vendors: () => exportCSV('vendors.csv', d?.vendors.list.map(v => ({ name: v.name, tier: v.tier, deals: v.deals, redemptions: v.redemptions, joined: v.joinedAt, active: v.active ? 1 : 0 })) ?? []),
    redemptions: () => exportCSV('redemptions.csv', (d?.traffic.labels ?? []).map((l, i) => ({ date: l, redemptions: d!.redemptions.byDay[i] }))),
    activity: () => exportCSV('activity.csv', d?.activity.map(a => ({ time: a.time, type: a.type, label: a.label, sub: a.sub })) ?? []),
  };

  return (
    <div style={{ display:'grid', gridTemplateColumns:'220px 1fr', height:'100vh', overflow:'hidden', background:'#080D14', color:'#C8D8E8', fontFamily:"'Space Grotesk', system-ui, sans-serif" }}>

      {/* ── Sidebar ───────────────────────────────────────────── */}
      <div style={{ background:'#0D1520', borderRight:'1px solid rgba(255,255,255,0.07)', display:'flex', flexDirection:'column', height:'100vh', overflowY:'auto' }}>
        <div style={{ padding:'20px 18px 16px', borderBottom:'1px solid rgba(255,255,255,0.07)' }}>
          <div style={{ fontSize:'1.3rem', fontWeight:700, color:'#fff', letterSpacing:'-0.5px' }}>PMM<span style={{ color:'#00D4B8' }}>Y</span></div>
          <div style={{ fontSize:'0.58rem', color:'rgba(255,255,255,0.3)', letterSpacing:'2px', marginTop:3, fontFamily:'monospace' }}>ADMIN ANALYTICS</div>
        </div>

        <div style={{ padding:'12px 8px 4px' }}>
          <div style={{ padding:'8px 10px 4px', fontSize:'0.58rem', color:'rgba(255,255,255,0.25)', letterSpacing:'2px', fontFamily:'monospace' }}>REPORTS</div>
          {NAV_ITEMS.map(item => (
            <div key={item.id}
              onClick={() => nav(item.id)}
              style={{ display:'flex', alignItems:'center', gap:10, padding:'9px 10px', cursor:'pointer', borderRadius:8, margin:'2px 0', background: section === item.id ? 'rgba(0,212,184,0.1)' : 'transparent', borderLeft: `2px solid ${section === item.id ? '#00D4B8' : 'transparent'}`, transition:'all 0.15s' }}
            >
              <span style={{ fontSize:'0.9rem' }}>{item.icon}</span>
              <span style={{ fontSize:'0.8rem', fontWeight: section === item.id ? 600 : 400, color: section === item.id ? '#fff' : 'rgba(255,255,255,0.55)' }}>{item.label}</span>
            </div>
          ))}
        </div>

        <div style={{ flex:1 }} />

        {/* Live indicator */}
        <div style={{ margin:14, padding:'11px 13px', background:'rgba(34,197,94,0.07)', border:'1px solid rgba(34,197,94,0.2)', borderRadius:9 }}>
          <div style={{ display:'flex', alignItems:'center', gap:7, marginBottom:4 }}>
            <div style={{ width:7, height:7, borderRadius:'50%', background:'#22C55E' }} />
            <span style={{ fontSize:'0.62rem', fontFamily:'monospace', color:'#22C55E', fontWeight:500 }}>LIVE DATA</span>
          </div>
          <div style={{ fontSize:'1.4rem', fontWeight:700, color:'#fff', letterSpacing:'-0.5px', lineHeight:1 }}>{d ? fmtNum(d.overview.totalRedemptions) : '—'}</div>
          <div style={{ fontSize:'0.6rem', color:'rgba(255,255,255,0.3)', fontFamily:'monospace', marginTop:2 }}>total redemptions</div>
        </div>

        <div style={{ padding:'14px 18px', borderTop:'1px solid rgba(255,255,255,0.07)', display:'flex', alignItems:'center', justifyContent:'space-between' }}>
          <div>
            <div style={{ fontSize:'0.7rem', fontWeight:700, color:'#fff' }}>Admin</div>
            <div style={{ fontSize:'0.62rem', color:'rgba(255,255,255,0.3)', fontFamily:'monospace' }}>Authenticated</div>
          </div>
          <button
            onClick={async () => {
              await fetch('/api/admin/auth/logout', { method: 'POST' });
              window.location.href = '/admin/login';
            }}
            style={{ padding:'5px 10px', borderRadius:6, border:'1px solid rgba(255,255,255,0.1)', background:'transparent', color:'rgba(255,255,255,0.4)', fontSize:'0.68rem', cursor:'pointer', fontFamily:'monospace' }}
          >
            Log out
          </button>
        </div>
      </div>

      {/* ── Main ─────────────────────────────────────────────── */}
      <div style={{ overflowY:'auto', display:'flex', flexDirection:'column', height:'100vh' }}>

        {/* Top bar */}
        <div style={{ background:'#0D1520', borderBottom:'1px solid rgba(255,255,255,0.07)', padding:'14px 24px', display:'flex', alignItems:'center', gap:12, position:'sticky', top:0, zIndex:10 }}>
          <div style={{ flex:1 }}>
            <div style={{ fontSize:'1.1rem', fontWeight:700, color:'#fff' }}>{SECTION_TITLES[section]}</div>
            {lastUpdated && <div style={{ fontSize:'0.62rem', color:'rgba(255,255,255,0.25)', fontFamily:'monospace' }}>Updated {lastUpdated}</div>}
          </div>

          {/* Date range */}
          <div style={{ display:'flex', gap:4 }}>
            {RANGES.map(r => (
              <button key={r.id} onClick={() => setRange(r.id)}
                style={{ padding:'5px 12px', borderRadius:6, border:'1px solid rgba(255,255,255,0.1)', background: range === r.id ? '#00D4B8' : 'transparent', color: range === r.id ? '#000' : 'rgba(255,255,255,0.5)', fontSize:'0.72rem', fontWeight:600, cursor:'pointer', transition:'all 0.15s' }}>
                {r.label}
              </button>
            ))}
          </div>

          <button onClick={fetchData} disabled={loading}
            style={{ padding:'7px 14px', borderRadius:7, border:'1px solid rgba(255,255,255,0.1)', background:'transparent', color:'rgba(255,255,255,0.6)', fontSize:'0.72rem', cursor:'pointer' }}>
            {loading ? '⟳ Loading…' : '⟳ Refresh'}
          </button>

          <button onClick={csvExports[section]}
            style={{ padding:'7px 16px', borderRadius:7, border:'none', background:'#00D4B8', color:'#000', fontSize:'0.72rem', fontWeight:700, cursor:'pointer' }}>
            ⬇ Export CSV
          </button>
        </div>

        {/* Content */}
        <div style={{ flex:1, padding:24 }}>
          {loading && !d ? (
            <div style={{ textAlign:'center', padding:80, color:'rgba(255,255,255,0.3)', fontFamily:'monospace', fontSize:'0.9rem' }}>⟳ Loading analytics…</div>
          ) : !d ? null : (

            <>
              {/* ── OVERVIEW ──────────────────────────────────── */}
              {section === 'overview' && (
                <div>
                  <div style={{ display:'grid', gridTemplateColumns:'repeat(5,1fr)', gap:12, marginBottom:20 }}>
                    {[
                      { label:'Active Vendors',     val: fmtNum(d.overview.activeVendors),     color:'#00D4B8' },
                      { label:'Active Deals',        val: fmtNum(d.overview.activeDeals),        color:'#3B82F6' },
                      { label:'Total Views',         val: fmtNum(d.overview.totalViews),         color:'#FFB800' },
                      { label:'Total Redemptions',   val: fmtNum(d.overview.totalRedemptions),   color:'#22C55E' },
                      { label:'MRR',                 val: `$${d.overview.mrr}`,                  color:'#A855F7' },
                    ].map(({ label, val, color }) => (
                      <div key={label} style={{ background:'#0D1520', border:'1px solid rgba(255,255,255,0.07)', borderRadius:12, padding:'16px 18px' }}>
                        <div style={{ fontSize:'1.6rem', fontWeight:800, color, letterSpacing:'-0.5px' }}>{val}</div>
                        <div style={{ fontSize:'0.72rem', color:'rgba(255,255,255,0.35)', marginTop:4, fontFamily:'monospace' }}>{label}</div>
                      </div>
                    ))}
                  </div>

                  <div style={{ display:'grid', gridTemplateColumns:'2fr 1fr', gap:16, marginBottom:16 }}>
                    <div style={{ background:'#0D1520', border:'1px solid rgba(255,255,255,0.07)', borderRadius:12, padding:'18px 20px' }}>
                      <div style={{ fontWeight:600, color:'#fff', marginBottom:4 }}>Redemptions & Vendor Signups Over Time</div>
                      <div style={{ fontSize:'0.62rem', color:'rgba(255,255,255,0.3)', fontFamily:'monospace', marginBottom:12 }}>
                        <span style={{ color:'#00D4B8' }}>— Redemptions</span> &nbsp; <span style={{ color:'#FFB800' }}>— Signups</span>
                      </div>
                      <canvas ref={chartRefs.trafficLine} style={{ width:'100%', height:160, display:'block' }} />
                    </div>
                    <div style={{ background:'#0D1520', border:'1px solid rgba(255,255,255,0.07)', borderRadius:12, padding:'18px 20px' }}>
                      <div style={{ fontWeight:600, color:'#fff', marginBottom:4 }}>Vendors by Tier</div>
                      <canvas ref={chartRefs.tierDonut} style={{ width:110, height:110, display:'block', margin:'12px auto' }} />
                      <div style={{ display:'flex', flexDirection:'column', gap:6, marginTop:8 }}>
                        {[['Free','#4A6A8A', d.overview.tierCounts.free],['Basic','#00D4B8',d.overview.tierCounts.basic],['Premium','#FFB800',d.overview.tierCounts.premium]].map(([label,color,count]) => (
                          <div key={String(label)} style={{ display:'flex', alignItems:'center', gap:8, fontSize:'0.75rem' }}>
                            <div style={{ width:8, height:8, borderRadius:'50%', background:String(color), flexShrink:0 }} />
                            <span style={{ color:'rgba(255,255,255,0.5)', flex:1 }}>{label}</span>
                            <span style={{ color:'#fff', fontWeight:600 }}>{count}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Top deals table */}
                  <div style={{ background:'#0D1520', border:'1px solid rgba(255,255,255,0.07)', borderRadius:12, padding:'18px 20px' }}>
                    <div style={{ fontWeight:600, color:'#fff', marginBottom:12 }}>Top Deals by Redemptions</div>
                    <table style={{ width:'100%', borderCollapse:'collapse', fontSize:'0.78rem' }}>
                      <thead>
                        <tr style={{ borderBottom:'1px solid rgba(255,255,255,0.07)' }}>
                          {['#','Deal','Vendor','Category','Views','Redemptions','CTR'].map(h => (
                            <th key={h} style={{ padding:'6px 10px', textAlign:'left', color:'rgba(255,255,255,0.3)', fontFamily:'monospace', fontSize:'0.65rem', fontWeight:500 }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {d.deals.topDeals.slice(0, 8).map((deal, i) => (
                          <tr key={deal.id} style={{ borderBottom:'1px solid rgba(255,255,255,0.04)' }}>
                            <td style={{ padding:'8px 10px', color:'rgba(255,255,255,0.25)', fontFamily:'monospace' }}>{i + 1}</td>
                            <td style={{ padding:'8px 10px', color:'#fff', fontWeight:600 }}>{deal.title}</td>
                            <td style={{ padding:'8px 10px', color:'rgba(255,255,255,0.5)' }}>{deal.vendor}</td>
                            <td style={{ padding:'8px 10px' }}><span style={{ background:'rgba(0,212,184,0.1)', color:'#00D4B8', borderRadius:4, padding:'1px 6px', fontSize:'0.65rem' }}>{deal.category ?? '—'}</span></td>
                            <td style={{ padding:'8px 10px', fontFamily:'monospace' }}>{deal.views.toLocaleString()}</td>
                            <td style={{ padding:'8px 10px', fontFamily:'monospace' }}>{deal.redemptions.toLocaleString()}</td>
                            <td style={{ padding:'8px 10px', color:'#00D4B8', fontFamily:'monospace', fontWeight:600 }}>{deal.ctr}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ── TRAFFIC ───────────────────────────────────── */}
              {section === 'traffic' && (
                <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
                  <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:12 }}>
                    {[
                      { label:'Total Redemptions', val: fmtNum(d.redemptions.total), color:'#00D4B8' },
                      { label:'New Vendors', val: fmtNum(d.traffic.vendorSignupsByDay.reduce((s,v)=>s+v,0)), color:'#FFB800' },
                      { label:'QR vs Link', val: `${d.redemptions.byMethod.qr} QR / ${d.redemptions.byMethod.link} Link`, color:'#3B82F6' },
                    ].map(({ label, val, color }) => (
                      <div key={label} style={{ background:'#0D1520', border:'1px solid rgba(255,255,255,0.07)', borderRadius:12, padding:'16px 18px' }}>
                        <div style={{ fontSize:'1.4rem', fontWeight:800, color, letterSpacing:'-0.5px' }}>{val}</div>
                        <div style={{ fontSize:'0.72rem', color:'rgba(255,255,255,0.35)', marginTop:4, fontFamily:'monospace' }}>{label}</div>
                      </div>
                    ))}
                  </div>
                  <div style={{ background:'#0D1520', border:'1px solid rgba(255,255,255,0.07)', borderRadius:12, padding:'18px 20px' }}>
                    <div style={{ fontWeight:600, color:'#fff', marginBottom:4 }}>Redemptions Over Time</div>
                    <div style={{ fontSize:'0.62rem', color:'rgba(255,255,255,0.3)', fontFamily:'monospace', marginBottom:12 }}>
                      <span style={{ color:'#00D4B8' }}>— Redemptions</span> &nbsp; <span style={{ color:'#FFB800' }}>— Vendor Signups</span>
                    </div>
                    <canvas ref={chartRefs.trafficLine} style={{ width:'100%', height:180, display:'block' }} />
                  </div>
                </div>
              )}

              {/* ── REVENUE ───────────────────────────────────── */}
              {section === 'revenue' && (
                <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
                  <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:12 }}>
                    {[
                      { label:'MRR', val:`$${d.revenue.mrr}`, color:'#22C55E' },
                      { label:'Free Vendors', val:String(d.revenue.tierCounts.free), color:'#4A6A8A' },
                      { label:'Basic ($10/mo)', val:String(d.revenue.tierCounts.basic), color:'#00D4B8' },
                      { label:'Premium ($20/mo)', val:String(d.revenue.tierCounts.premium), color:'#FFB800' },
                    ].map(({ label, val, color }) => (
                      <div key={label} style={{ background:'#0D1520', border:'1px solid rgba(255,255,255,0.07)', borderRadius:12, padding:'16px 18px' }}>
                        <div style={{ fontSize:'1.5rem', fontWeight:800, color, letterSpacing:'-0.5px' }}>{val}</div>
                        <div style={{ fontSize:'0.72rem', color:'rgba(255,255,255,0.35)', marginTop:4, fontFamily:'monospace' }}>{label}</div>
                      </div>
                    ))}
                  </div>
                  <div style={{ background:'#0D1520', border:'1px solid rgba(255,255,255,0.07)', borderRadius:12, padding:'18px 20px' }}>
                    <div style={{ fontWeight:600, color:'#fff', marginBottom:12 }}>Subscription Tier Breakdown</div>
                    <table style={{ width:'100%', borderCollapse:'collapse', fontSize:'0.82rem' }}>
                      <thead>
                        <tr style={{ borderBottom:'1px solid rgba(255,255,255,0.07)' }}>
                          {['Tier','Vendors','Revenue/mo','% of MRR'].map(h => (
                            <th key={h} style={{ padding:'6px 10px', textAlign:'left', color:'rgba(255,255,255,0.3)', fontFamily:'monospace', fontSize:'0.65rem' }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {d.revenue.tierBreakdown.map(row => (
                          <tr key={row.tier} style={{ borderBottom:'1px solid rgba(255,255,255,0.04)' }}>
                            <td style={{ padding:'10px 10px', color:'#fff', fontWeight:600 }}>{row.tier}</td>
                            <td style={{ padding:'10px 10px', fontFamily:'monospace' }}>{row.count}</td>
                            <td style={{ padding:'10px 10px', color:'#22C55E', fontFamily:'monospace', fontWeight:600 }}>${row.revenue}</td>
                            <td style={{ padding:'10px 10px', fontFamily:'monospace', color:'rgba(255,255,255,0.5)' }}>{d.revenue.mrr > 0 ? ((row.revenue / d.revenue.mrr) * 100).toFixed(0) + '%' : '—'}</td>
                          </tr>
                        ))}
                        <tr style={{ borderTop:'2px solid rgba(255,255,255,0.1)' }}>
                          <td colSpan={2} style={{ padding:'10px', color:'rgba(255,255,255,0.5)', fontSize:'0.72rem' }}>Total MRR</td>
                          <td style={{ padding:'10px', color:'#22C55E', fontWeight:800, fontSize:'1rem', fontFamily:'monospace' }}>${d.revenue.mrr}</td>
                          <td />
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ── DEALS ─────────────────────────────────────── */}
              {section === 'deals' && (
                <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
                  <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:12 }}>
                    {[
                      { label:'Active Deals', val:String(d.deals.totalActive), color:'#00D4B8' },
                      { label:'Total Deals', val:String(d.deals.totalAll), color:'#3B82F6' },
                      { label:'Total Redemptions', val: fmtNum(d.overview.totalRedemptions), color:'#22C55E' },
                    ].map(({ label, val, color }) => (
                      <div key={label} style={{ background:'#0D1520', border:'1px solid rgba(255,255,255,0.07)', borderRadius:12, padding:'16px 18px' }}>
                        <div style={{ fontSize:'1.5rem', fontWeight:800, color, letterSpacing:'-0.5px' }}>{val}</div>
                        <div style={{ fontSize:'0.72rem', color:'rgba(255,255,255,0.35)', marginTop:4, fontFamily:'monospace' }}>{label}</div>
                      </div>
                    ))}
                  </div>
                  <div style={{ background:'#0D1520', border:'1px solid rgba(255,255,255,0.07)', borderRadius:12, padding:'18px 20px' }}>
                    <div style={{ fontWeight:600, color:'#fff', marginBottom:12 }}>All Deals — Performance</div>
                    <table style={{ width:'100%', borderCollapse:'collapse', fontSize:'0.78rem' }}>
                      <thead>
                        <tr style={{ borderBottom:'1px solid rgba(255,255,255,0.07)' }}>
                          {['#','Deal','Vendor','Category','Views','Redeemed','CTR','Status'].map(h => (
                            <th key={h} style={{ padding:'6px 10px', textAlign:'left', color:'rgba(255,255,255,0.3)', fontFamily:'monospace', fontSize:'0.65rem', fontWeight:500 }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {d.deals.topDeals.map((deal, i) => (
                          <tr key={deal.id} style={{ borderBottom:'1px solid rgba(255,255,255,0.04)' }}>
                            <td style={{ padding:'8px 10px', color:'rgba(255,255,255,0.25)', fontFamily:'monospace' }}>{i + 1}</td>
                            <td style={{ padding:'8px 10px', color:'#fff', fontWeight:600, maxWidth:200 }}>{deal.title}</td>
                            <td style={{ padding:'8px 10px', color:'rgba(255,255,255,0.5)' }}>{deal.vendor}</td>
                            <td style={{ padding:'8px 10px' }}><span style={{ background:'rgba(0,212,184,0.1)', color:'#00D4B8', borderRadius:4, padding:'1px 6px', fontSize:'0.65rem' }}>{deal.category ?? '—'}</span></td>
                            <td style={{ padding:'8px 10px', fontFamily:'monospace' }}>{deal.views.toLocaleString()}</td>
                            <td style={{ padding:'8px 10px', fontFamily:'monospace' }}>{deal.redemptions.toLocaleString()}</td>
                            <td style={{ padding:'8px 10px', color:'#00D4B8', fontFamily:'monospace', fontWeight:600 }}>{deal.ctr}</td>
                            <td style={{ padding:'8px 10px' }}>
                              <span style={{ fontSize:'0.65rem', padding:'2px 7px', borderRadius:4, background: deal.isActive ? 'rgba(34,197,94,0.15)' : 'rgba(255,77,109,0.1)', color: deal.isActive ? '#22C55E' : '#FF4D6D' }}>
                                {deal.isActive ? 'Active' : 'Paused'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ── VENDORS ───────────────────────────────────── */}
              {section === 'vendors' && (
                <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
                  <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:12 }}>
                    {[
                      { label:'Total Vendors', val:String(d.vendors.total), color:'#fff' },
                      { label:'Active', val:String(d.vendors.active), color:'#22C55E' },
                      { label:'Free', val:String(d.vendors.tierCounts.free ?? 0), color:'#4A6A8A' },
                      { label:'Paid (Basic+Premium)', val:String((d.vendors.tierCounts.basic ?? 0)+(d.vendors.tierCounts.premium ?? 0)), color:'#FFB800' },
                    ].map(({ label, val, color }) => (
                      <div key={label} style={{ background:'#0D1520', border:'1px solid rgba(255,255,255,0.07)', borderRadius:12, padding:'16px 18px' }}>
                        <div style={{ fontSize:'1.5rem', fontWeight:800, color, letterSpacing:'-0.5px' }}>{val}</div>
                        <div style={{ fontSize:'0.72rem', color:'rgba(255,255,255,0.35)', marginTop:4, fontFamily:'monospace' }}>{label}</div>
                      </div>
                    ))}
                  </div>
                  <div style={{ background:'#0D1520', border:'1px solid rgba(255,255,255,0.07)', borderRadius:12, padding:'18px 20px' }}>
                    <div style={{ fontWeight:600, color:'#fff', marginBottom:12 }}>Vendor Signups Over Time</div>
                    <canvas ref={chartRefs.vendorBar} style={{ width:'100%', height:120, display:'block' }} />
                  </div>
                  <div style={{ background:'#0D1520', border:'1px solid rgba(255,255,255,0.07)', borderRadius:12, padding:'18px 20px' }}>
                    <div style={{ fontWeight:600, color:'#fff', marginBottom:12 }}>All Vendors</div>
                    <table style={{ width:'100%', borderCollapse:'collapse', fontSize:'0.78rem' }}>
                      <thead>
                        <tr style={{ borderBottom:'1px solid rgba(255,255,255,0.07)' }}>
                          {['Business','Tier','Deals','Redemptions','Joined','Status'].map(h => (
                            <th key={h} style={{ padding:'6px 10px', textAlign:'left', color:'rgba(255,255,255,0.3)', fontFamily:'monospace', fontSize:'0.65rem' }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {d.vendors.list.slice(0, 30).map(v => (
                          <tr key={v.id} style={{ borderBottom:'1px solid rgba(255,255,255,0.04)' }}>
                            <td style={{ padding:'8px 10px', color:'#fff', fontWeight:600 }}>{v.name}</td>
                            <td style={{ padding:'8px 10px' }}>
                              <span style={{ fontSize:'0.65rem', padding:'2px 7px', borderRadius:4, background: v.tier==='premium'?'rgba(255,184,0,0.15)':v.tier==='basic'?'rgba(0,212,184,0.1)':'rgba(255,255,255,0.06)', color:v.tier==='premium'?'#FFB800':v.tier==='basic'?'#00D4B8':'rgba(255,255,255,0.4)' }}>{v.tier}</span>
                            </td>
                            <td style={{ padding:'8px 10px', fontFamily:'monospace' }}>{v.deals}</td>
                            <td style={{ padding:'8px 10px', fontFamily:'monospace' }}>{v.redemptions}</td>
                            <td style={{ padding:'8px 10px', color:'rgba(255,255,255,0.4)', fontFamily:'monospace', fontSize:'0.7rem' }}>{new Date(v.joinedAt).toLocaleDateString()}</td>
                            <td style={{ padding:'8px 10px' }}>
                              <span style={{ fontSize:'0.65rem', padding:'2px 7px', borderRadius:4, background: v.active?'rgba(34,197,94,0.15)':'rgba(255,77,109,0.1)', color:v.active?'#22C55E':'#FF4D6D' }}>
                                {v.active ? 'Active' : 'Inactive'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ── REDEMPTIONS ───────────────────────────────── */}
              {section === 'redemptions' && (
                <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
                  <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:12 }}>
                    {[
                      { label:'Redemptions in Period', val: fmtNum(d.redemptions.total), color:'#00D4B8' },
                      { label:'QR Scans', val: fmtNum(d.redemptions.byMethod.qr), color:'#3B82F6' },
                      { label:'Link Clicks', val: fmtNum(d.redemptions.byMethod.link), color:'#FFB800' },
                    ].map(({ label, val, color }) => (
                      <div key={label} style={{ background:'#0D1520', border:'1px solid rgba(255,255,255,0.07)', borderRadius:12, padding:'16px 18px' }}>
                        <div style={{ fontSize:'1.5rem', fontWeight:800, color, letterSpacing:'-0.5px' }}>{val}</div>
                        <div style={{ fontSize:'0.72rem', color:'rgba(255,255,255,0.35)', marginTop:4, fontFamily:'monospace' }}>{label}</div>
                      </div>
                    ))}
                  </div>
                  <div style={{ display:'grid', gridTemplateColumns:'2fr 1fr', gap:16 }}>
                    <div style={{ background:'#0D1520', border:'1px solid rgba(255,255,255,0.07)', borderRadius:12, padding:'18px 20px' }}>
                      <div style={{ fontWeight:600, color:'#fff', marginBottom:12 }}>Redemptions by Day</div>
                      <canvas ref={chartRefs.redeemBar} style={{ width:'100%', height:140, display:'block' }} />
                    </div>
                    <div style={{ background:'#0D1520', border:'1px solid rgba(255,255,255,0.07)', borderRadius:12, padding:'18px 20px' }}>
                      <div style={{ fontWeight:600, color:'#fff', marginBottom:4 }}>QR vs Link</div>
                      <canvas ref={chartRefs.methodDonut} style={{ width:110, height:110, display:'block', margin:'12px auto' }} />
                      <div style={{ display:'flex', flexDirection:'column', gap:6, marginTop:8 }}>
                        {[['QR Scan','#00D4B8',d.redemptions.byMethod.qr],['Link Click','#FFB800',d.redemptions.byMethod.link]].map(([l,c,v]) => (
                          <div key={String(l)} style={{ display:'flex', alignItems:'center', gap:8, fontSize:'0.75rem' }}>
                            <div style={{ width:8, height:8, borderRadius:'50%', background:String(c), flexShrink:0 }} />
                            <span style={{ flex:1, color:'rgba(255,255,255,0.5)' }}>{l}</span>
                            <span style={{ color:'#fff', fontWeight:600 }}>{v}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div style={{ background:'#0D1520', border:'1px solid rgba(255,255,255,0.07)', borderRadius:12, padding:'18px 20px' }}>
                    <div style={{ fontWeight:600, color:'#fff', marginBottom:12 }}>Redemptions by Hour of Day (All Time)</div>
                    <canvas ref={chartRefs.hourBar} style={{ width:'100%', height:100, display:'block' }} />
                    <div style={{ display:'flex', justifyContent:'space-between', marginTop:4 }}>
                      {['12am','3am','6am','9am','12pm','3pm','6pm','9pm'].map(l => (
                        <span key={l} style={{ fontSize:'0.6rem', color:'rgba(255,255,255,0.25)', fontFamily:'monospace' }}>{l}</span>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* ── ACTIVITY ──────────────────────────────────── */}
              {section === 'activity' && (
                <div style={{ background:'#0D1520', border:'1px solid rgba(255,255,255,0.07)', borderRadius:12, padding:'18px 20px' }}>
                  <div style={{ fontWeight:600, color:'#fff', marginBottom:16 }}>Activity Log — Last {range}</div>
                  <div style={{ display:'flex', flexDirection:'column', gap:0 }}>
                    {d.activity.map((item, i) => (
                      <div key={i} style={{ display:'flex', alignItems:'flex-start', gap:12, padding:'10px 0', borderBottom:'1px solid rgba(255,255,255,0.04)' }}>
                        <span style={{ fontSize:'1rem', flexShrink:0, marginTop:1 }}>{item.icon}</span>
                        <div style={{ flex:1 }}>
                          <div style={{ fontSize:'0.82rem', color:'#fff', fontWeight:500 }}>{item.label}</div>
                          {item.sub && <div style={{ fontSize:'0.7rem', color:'rgba(255,255,255,0.35)', marginTop:1 }}>{item.sub}</div>}
                        </div>
                        <div style={{ fontSize:'0.65rem', color:'rgba(255,255,255,0.25)', fontFamily:'monospace', flexShrink:0, textAlign:'right' }}>
                          {item.time ? fmtDate(item.time) : '—'}
                        </div>
                      </div>
                    ))}
                    {d.activity.length === 0 && (
                      <div style={{ color:'rgba(255,255,255,0.25)', fontFamily:'monospace', padding:'24px 0', textAlign:'center' }}>No activity in this period.</div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
