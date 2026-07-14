'use client';

import { useState, useCallback, useEffect, Fragment } from 'react';

/* ─── Types ───────────────────────────────────────────────────────── */
interface EmailStep {
  id: string; sequence_id: string; step_order: number;
  name: string; subject: string; body_html: string;
  delay_days: number | null; scheduled_at: string | null;
}
interface EmailSequence {
  id: string; name: string; description: string | null;
  is_active: boolean; steps: EmailStep[];
}
interface EmailLog {
  id: string; step_id: string | null;
  step_name: string; step_subject: string; step_body: string; sequence_name: string;
  recipient_email: string; recipient_name: string | null;
  status: 'pending' | 'sent' | 'failed';
  scheduled_at: string | null; sent_at: string | null; error_message: string | null;
}
type LogFilter  = 'all' | 'pending' | 'sent' | 'failed';
type ActiveTab  = 'sequences' | 'log';

/* ─── Design tokens (matches admin dark theme) ────────────────────── */
const MONO  = 'JetBrains Mono,monospace';
const C     = { bg: '#0D1520', border: 'rgba(255,255,255,0.07)', muted: '#4A6A8A', text: '#C8D8E8', teal: '#00D4B8', amber: '#FFB800', red: '#FF4D6D', green: '#22C55E' };
const card  = { background: C.bg, border: `1px solid ${C.border}`, borderRadius: 12, overflow: 'hidden' as const };
const th    = { padding: '10px 16px', textAlign: 'left' as const, fontFamily: MONO, fontSize: '0.62rem', color: C.muted, fontWeight: 500, textTransform: 'uppercase' as const, letterSpacing: '1px', borderBottom: `1px solid ${C.border}`, background: '#0A111D' };
const td    = { padding: '11px 16px', borderBottom: `1px solid rgba(255,255,255,0.04)`, fontSize: '0.8rem', color: C.text, verticalAlign: 'middle' as const };

function Pill({ label, color }: { label: string; color: string }) {
  return <span style={{ display:'inline-block', padding:'2px 9px', borderRadius:99, fontFamily:MONO, fontSize:'0.62rem', fontWeight:500, background:color+'1F', color }}>{label}</span>;
}
function Btn({ onClick, children, accent, disabled, small }: { onClick: () => void; children: React.ReactNode; accent?: boolean; disabled?: boolean; small?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} style={{
      background: accent ? C.teal : 'transparent',
      border: accent ? 'none' : `1px solid ${C.border}`,
      borderRadius: 6, cursor: disabled ? 'not-allowed' : 'pointer',
      color: accent ? '#080D14' : C.text,
      fontFamily: MONO, fontSize: small ? '0.62rem' : '0.68rem', fontWeight: accent ? 700 : 400,
      padding: small ? '3px 8px' : '6px 12px', opacity: disabled ? 0.5 : 1,
    }}>{children}</button>
  );
}
function fmtDate(s: string | null) {
  if (!s) return '—';
  return new Date(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/* ─── Main component ─────────────────────────────────────────────── */
export default function EmailAutomation() {
  const [tab,       setTab]       = useState<ActiveTab>('sequences');
  const [sequences, setSequences] = useState<EmailSequence[]>([]);
  const [logs,      setLogs]      = useState<EmailLog[]>([]);
  const [seqLoading, setSeqLoading] = useState(false);
  const [logLoading, setLogLoading] = useState(false);
  const [logFilter,  setLogFilter]  = useState<LogFilter>('all');

  /* Expand/collapse sequences */
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  /* Sequence add/edit form */
  const [seqPanel, setSeqPanel] = useState<{ id?: string; name: string; description: string } | null>(null);
  const [seqSaving, setSeqSaving] = useState(false);

  /* Step editor panel */
  const [stepPanel, setStepPanel] = useState<{
    id?: string; sequenceId: string; sequenceName: string;
    step_order: number;
    name: string; subject: string; body_html: string;
    scheduleType: 'none' | 'relative' | 'absolute';
    delay_days: string; scheduled_at: string;
  } | null>(null);
  const [stepSaving,  setStepSaving]  = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  /* Schedule-send modal */
  const [schedModal, setSchedModal] = useState<{ step_id: string; step_name: string; sequence_name: string } | null>(null);
  const [schedForm,  setSchedForm]  = useState({ recipient_email: '', recipient_name: '', scheduled_at: '' });
  const [schedSaving, setSchedSaving] = useState(false);

  /* Manual send */
  const [sendingId, setSendingId] = useState<string | null>(null);

  /* ─── Fetch ─────────────────────────────────────────────────── */
  const fetchSequences = useCallback(async () => {
    setSeqLoading(true);
    try {
      const res = await fetch('/api/admin/email-automation/sequences');
      if (res.status === 403) { window.location.href = '/admin/login'; return; }
      const json = await res.json();
      setSequences(json.sequences ?? []);
    } finally { setSeqLoading(false); }
  }, []);

  const fetchLogs = useCallback(async (filter: LogFilter = 'all') => {
    setLogLoading(true);
    try {
      const res = await fetch(`/api/admin/email-automation/logs${filter !== 'all' ? `?status=${filter}` : ''}`);
      const json = await res.json();
      setLogs(json.logs ?? []);
    } finally { setLogLoading(false); }
  }, []);

  useEffect(() => { fetchSequences(); }, [fetchSequences]);
  useEffect(() => { if (tab === 'log') fetchLogs(logFilter); }, [tab, logFilter, fetchLogs]);

  /* ─── Sequence CRUD ─────────────────────────────────────────── */
  const saveSequence = async () => {
    if (!seqPanel || !seqPanel.name.trim()) return;
    setSeqSaving(true);
    const method = seqPanel.id ? 'PATCH' : 'POST';
    const body   = seqPanel.id
      ? { id: seqPanel.id, name: seqPanel.name, description: seqPanel.description }
      : { name: seqPanel.name, description: seqPanel.description };
    const res = await fetch('/api/admin/email-automation/sequences', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (res.ok) { setSeqPanel(null); fetchSequences(); }
    setSeqSaving(false);
  };

  const deleteSequence = async (id: string, name: string) => {
    if (!confirm(`Delete sequence "${name}" and all its steps?`)) return;
    await fetch('/api/admin/email-automation/sequences', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
    fetchSequences();
  };

  const toggleActive = async (id: string, is_active: boolean) => {
    await fetch('/api/admin/email-automation/sequences', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, is_active: !is_active }) });
    setSequences(prev => prev.map(s => s.id === id ? { ...s, is_active: !is_active } : s));
  };

  /* ─── Step CRUD ─────────────────────────────────────────────── */
  const openNewStep = (seq: EmailSequence) => {
    setShowPreview(false);
    setStepPanel({ sequenceId: seq.id, sequenceName: seq.name, step_order: seq.steps.length, name: '', subject: '', body_html: '', scheduleType: 'none', delay_days: '0', scheduled_at: '' });
  };
  const openEditStep = (seq: EmailSequence, step: EmailStep) => {
    setShowPreview(false);
    setStepPanel({
      id: step.id, sequenceId: seq.id, sequenceName: seq.name,
      step_order: step.step_order,
      name: step.name, subject: step.subject, body_html: step.body_html,
      scheduleType: step.delay_days !== null ? 'relative' : step.scheduled_at ? 'absolute' : 'none',
      delay_days:   String(step.delay_days ?? 0),
      scheduled_at: step.scheduled_at ? step.scheduled_at.slice(0, 16) : '',
    });
  };
  const saveStep = async () => {
    if (!stepPanel || !stepPanel.name.trim()) return;
    setStepSaving(true);
    const payload = {
      name:         stepPanel.name,
      subject:      stepPanel.subject,
      body_html:    stepPanel.body_html,
      step_order:   stepPanel.step_order,
      delay_days:   stepPanel.scheduleType === 'relative' ? parseInt(stepPanel.delay_days) : null,
      scheduled_at: stepPanel.scheduleType === 'absolute' ? stepPanel.scheduled_at : null,
    };
    const method = stepPanel.id ? 'PATCH' : 'POST';
    const body   = stepPanel.id ? { id: stepPanel.id, ...payload } : { sequence_id: stepPanel.sequenceId, ...payload };
    const res = await fetch('/api/admin/email-automation/steps', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (res.ok) { setStepPanel(null); fetchSequences(); }
    setStepSaving(false);
  };
  const deleteStep = async (id: string, name: string) => {
    if (!confirm(`Delete step "${name}"?`)) return;
    await fetch('/api/admin/email-automation/steps', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
    fetchSequences();
  };

  /* ─── Schedule + Manual send ────────────────────────────────── */
  const scheduleEmail = async () => {
    if (!schedModal || !schedForm.recipient_email.trim()) return;
    setSchedSaving(true);
    const res = await fetch('/api/admin/email-automation/logs', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'schedule', step_id: schedModal.step_id, recipient_email: schedForm.recipient_email.trim(), recipient_name: schedForm.recipient_name.trim() || null, scheduled_at: schedForm.scheduled_at || null }),
    });
    if (res.ok) { setSchedModal(null); setSchedForm({ recipient_email: '', recipient_name: '', scheduled_at: '' }); if (tab === 'log') fetchLogs(logFilter); }
    setSchedSaving(false);
  };

  const sendNow = async (log_id: string) => {
    setSendingId(log_id);
    const res = await fetch('/api/admin/email-automation/logs', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'send', log_id }),
    });
    if (res.ok) {
      setLogs(prev => prev.map(l => l.id === log_id ? { ...l, status: 'sent', sent_at: new Date().toISOString() } : l));
    } else {
      setLogs(prev => prev.map(l => l.id === log_id ? { ...l, status: 'failed' } : l));
    }
    setSendingId(null);
  };

  /* ─── Derived stats ─────────────────────────────────────────── */
  const totalSteps  = sequences.reduce((n, s) => n + s.steps.length, 0);
  const sentCount   = logs.filter(l => l.status === 'sent').length;
  const pendingCount = logs.filter(l => l.status === 'pending').length;

  /* ─── Step editor panel ──────────────────────────────────────── */
  const StepEditor = stepPanel && (
    <div style={{ position: 'fixed', top: 0, right: 0, bottom: 0, width: 520, background: '#080D14', borderLeft: `1px solid ${C.border}`, zIndex: 50, display: 'flex', flexDirection: 'column', boxShadow: '-8px 0 32px rgba(0,0,0,0.4)' }}>
      <div style={{ padding: '18px 24px', borderBottom: `1px solid ${C.border}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontWeight: 700, color: '#fff', fontSize: '0.95rem' }}>{stepPanel.id ? 'Edit Step' : 'New Step'}</div>
          <div style={{ fontFamily: MONO, fontSize: '0.62rem', color: C.muted, marginTop: 2 }}>{stepPanel.sequenceName}</div>
        </div>
        <Btn onClick={() => setStepPanel(null)}>✕ Close</Btn>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Name */}
        <div>
          <label style={{ display: 'block', fontFamily: MONO, fontSize: '0.62rem', color: C.muted, marginBottom: 6, textTransform: 'uppercase', letterSpacing: '1px' }}>Step Name</label>
          <input value={stepPanel.name} onChange={e => setStepPanel(p => p && ({ ...p, name: e.target.value }))}
            placeholder="e.g., Welcome Email"
            style={{ width: '100%', background: '#0D1520', border: `1px solid ${C.border}`, borderRadius: 6, color: '#fff', fontFamily: MONO, fontSize: '0.8rem', padding: '8px 12px', boxSizing: 'border-box' }} />
        </div>

        {/* Subject */}
        <div>
          <label style={{ display: 'block', fontFamily: MONO, fontSize: '0.62rem', color: C.muted, marginBottom: 6, textTransform: 'uppercase', letterSpacing: '1px' }}>Email Subject</label>
          <input value={stepPanel.subject} onChange={e => setStepPanel(p => p && ({ ...p, subject: e.target.value }))}
            placeholder="e.g., Welcome to PMMY!"
            style={{ width: '100%', background: '#0D1520', border: `1px solid ${C.border}`, borderRadius: 6, color: '#fff', fontFamily: MONO, fontSize: '0.8rem', padding: '8px 12px', boxSizing: 'border-box' }} />
        </div>

        {/* Schedule */}
        <div>
          <label style={{ display: 'block', fontFamily: MONO, fontSize: '0.62rem', color: C.muted, marginBottom: 8, textTransform: 'uppercase', letterSpacing: '1px' }}>Send Schedule</label>
          <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
            {(['none', 'relative', 'absolute'] as const).map(t => (
              <button key={t} onClick={() => setStepPanel(p => p && ({ ...p, scheduleType: t }))}
                style={{ background: stepPanel.scheduleType === t ? C.teal + '22' : 'transparent', border: `1px solid ${stepPanel.scheduleType === t ? C.teal : C.border}`, borderRadius: 6, color: stepPanel.scheduleType === t ? C.teal : C.muted, fontFamily: MONO, fontSize: '0.62rem', padding: '4px 10px', cursor: 'pointer' }}>
                {t === 'none' ? 'No Schedule' : t === 'relative' ? 'Relative Delay' : 'Specific Date'}
              </button>
            ))}
          </div>
          {stepPanel.scheduleType === 'relative' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="number" min="0" value={stepPanel.delay_days} onChange={e => setStepPanel(p => p && ({ ...p, delay_days: e.target.value }))}
                style={{ width: 70, background: '#0D1520', border: `1px solid ${C.border}`, borderRadius: 6, color: '#fff', fontFamily: MONO, fontSize: '0.8rem', padding: '6px 10px' }} />
              <span style={{ color: C.muted, fontSize: '0.8rem' }}>days after trigger</span>
            </div>
          )}
          {stepPanel.scheduleType === 'absolute' && (
            <input type="datetime-local" value={stepPanel.scheduled_at} onChange={e => setStepPanel(p => p && ({ ...p, scheduled_at: e.target.value }))}
              style={{ background: '#0D1520', border: `1px solid ${C.border}`, borderRadius: 6, color: '#fff', fontFamily: MONO, fontSize: '0.8rem', padding: '6px 10px', colorScheme: 'dark' }} />
          )}
        </div>

        {/* Body */}
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <label style={{ fontFamily: MONO, fontSize: '0.62rem', color: C.muted, textTransform: 'uppercase', letterSpacing: '1px' }}>Email Body (HTML)</label>
            <Btn small onClick={() => setShowPreview(p => !p)}>{showPreview ? 'Edit' : 'Preview'}</Btn>
          </div>
          {showPreview ? (
            <div style={{ background: '#fff', borderRadius: 6, padding: 16, minHeight: 200, maxHeight: 360, overflowY: 'auto' }}
              dangerouslySetInnerHTML={{ __html: stepPanel.body_html || '<p style="color:#999">No content yet.</p>' }} />
          ) : (
            <textarea value={stepPanel.body_html} onChange={e => setStepPanel(p => p && ({ ...p, body_html: e.target.value }))}
              placeholder="<p>Hello {{name}},</p><p>Welcome to PMMY!</p>"
              style={{ width: '100%', minHeight: 220, background: '#0D1520', border: `1px solid ${C.border}`, borderRadius: 6, color: '#fff', fontFamily: MONO, fontSize: '0.75rem', padding: '10px 12px', resize: 'vertical', boxSizing: 'border-box' }} />
          )}
          <div style={{ fontFamily: MONO, fontSize: '0.6rem', color: C.muted, marginTop: 4 }}>Supports HTML. Use {`{{name}}`} and {`{{email}}`} as placeholders.</div>
        </div>
      </div>

      <div style={{ padding: '14px 24px', borderTop: `1px solid ${C.border}`, display: 'flex', gap: 8 }}>
        <Btn accent onClick={saveStep} disabled={stepSaving}>{stepSaving ? 'Saving…' : stepPanel.id ? 'Save Changes' : 'Create Step'}</Btn>
        <Btn onClick={() => setStepPanel(null)}>Cancel</Btn>
      </div>
    </div>
  );

  /* ─── Schedule modal ─────────────────────────────────────────── */
  const ScheduleModal = schedModal && (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 60, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ ...card, width: 420, padding: 24 }}>
        <div style={{ fontWeight: 700, color: '#fff', marginBottom: 4 }}>Schedule Email</div>
        <div style={{ fontFamily: MONO, fontSize: '0.65rem', color: C.muted, marginBottom: 18 }}>{schedModal.sequence_name} › {schedModal.step_name}</div>
        {(['recipient_email', 'recipient_name'] as const).map(field => (
          <div key={field} style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontFamily: MONO, fontSize: '0.6rem', color: C.muted, textTransform: 'uppercase', letterSpacing: '1px', marginBottom: 5 }}>
              {field === 'recipient_email' ? 'Recipient Email *' : 'Name (optional)'}
            </label>
            <input value={schedForm[field]} onChange={e => setSchedForm(p => ({ ...p, [field]: e.target.value }))}
              type={field === 'recipient_email' ? 'email' : 'text'}
              placeholder={field === 'recipient_email' ? 'vendor@example.com' : 'Jane Smith'}
              style={{ width: '100%', background: '#111C2B', border: `1px solid ${C.border}`, borderRadius: 6, color: '#fff', fontFamily: MONO, fontSize: '0.78rem', padding: '8px 10px', boxSizing: 'border-box' }} />
          </div>
        ))}
        <div style={{ marginBottom: 18 }}>
          <label style={{ display: 'block', fontFamily: MONO, fontSize: '0.6rem', color: C.muted, textTransform: 'uppercase', letterSpacing: '1px', marginBottom: 5 }}>Send Date / Time (leave blank for ASAP)</label>
          <input type="datetime-local" value={schedForm.scheduled_at} onChange={e => setSchedForm(p => ({ ...p, scheduled_at: e.target.value }))}
            style={{ background: '#111C2B', border: `1px solid ${C.border}`, borderRadius: 6, color: '#fff', fontFamily: MONO, fontSize: '0.78rem', padding: '8px 10px', colorScheme: 'dark' }} />
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Btn accent onClick={scheduleEmail} disabled={schedSaving}>{schedSaving ? 'Scheduling…' : 'Schedule'}</Btn>
          <Btn onClick={() => setSchedModal(null)}>Cancel</Btn>
        </div>
      </div>
    </div>
  );

  /* ─── Render ─────────────────────────────────────────────────── */
  return (
    <>
      {StepEditor}
      {ScheduleModal}

      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: '1.15rem', fontWeight: 700, color: '#fff' }}>Email Automation</div>
        <div style={{ fontFamily: MONO, fontSize: '0.65rem', color: C.muted, marginTop: 3 }}>Multi-step sequences · Scheduled sending · Send log</div>
      </div>

      {/* KPI row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 14, marginBottom: 24 }}>
        {[
          { label: 'Sequences',       val: sequences.length,                          accent: C.teal  },
          { label: 'Active',          val: sequences.filter(s => s.is_active).length, accent: C.green },
          { label: 'Total Steps',     val: totalSteps,                                accent: C.amber },
          { label: 'Emails Sent',     val: sentCount,                                 accent: '#3B82F6' },
        ].map(({ label, val, accent }) => (
          <div key={label} style={{ ...card, padding: '16px 18px', position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 2, background: `linear-gradient(90deg,${accent},transparent)` }} />
            <div style={{ fontFamily: MONO, fontSize: '0.6rem', color: C.muted, textTransform: 'uppercase', letterSpacing: '1.5px', marginBottom: 8 }}>{label}</div>
            <div style={{ fontSize: '1.9rem', fontWeight: 700, color: '#fff', letterSpacing: '-1px', lineHeight: 1 }}>{val}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 16, borderBottom: `1px solid ${C.border}`, paddingBottom: 0 }}>
        {(['sequences', 'log'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)} style={{
            background: 'transparent', border: 'none',
            borderBottom: `2px solid ${tab === t ? C.teal : 'transparent'}`,
            color: tab === t ? C.teal : C.muted,
            fontFamily: MONO, fontSize: '0.72rem', fontWeight: 600,
            padding: '8px 16px', cursor: 'pointer', marginBottom: -1, textTransform: 'capitalize',
          }}>{t === 'log' ? 'Send Log' : 'Sequences'}</button>
        ))}
        <div style={{ flex: 1 }} />
        {tab === 'sequences' && <Btn accent onClick={() => setSeqPanel({ name: '', description: '' })}>+ New Sequence</Btn>}
        {tab === 'log' && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {(['all', 'pending', 'sent', 'failed'] as LogFilter[]).map(f => (
              <button key={f} onClick={() => setLogFilter(f)} style={{
                background: logFilter === f ? C.teal + '22' : 'transparent',
                border: `1px solid ${logFilter === f ? C.teal : C.border}`,
                borderRadius: 6, color: logFilter === f ? C.teal : C.muted,
                fontFamily: MONO, fontSize: '0.6rem', padding: '4px 10px', cursor: 'pointer', textTransform: 'capitalize',
              }}>{f}</button>
            ))}
          </div>
        )}
      </div>

      {/* ── Sequences tab ── */}
      {tab === 'sequences' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>

          {/* Add / edit sequence inline form */}
          {seqPanel && (
            <div style={{ ...card, padding: 20, border: `1px solid ${C.teal}40` }}>
              <div style={{ fontWeight: 600, color: '#fff', marginBottom: 14 }}>{seqPanel.id ? 'Edit Sequence' : 'New Sequence'}</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
                <div>
                  <label style={{ display: 'block', fontFamily: MONO, fontSize: '0.6rem', color: C.muted, textTransform: 'uppercase', letterSpacing: '1px', marginBottom: 5 }}>Name *</label>
                  <input autoFocus value={seqPanel.name} onChange={e => setSeqPanel(p => p && ({ ...p, name: e.target.value }))}
                    onKeyDown={e => e.key === 'Enter' && saveSequence()}
                    placeholder="e.g., Welcome Series"
                    style={{ width: '100%', background: '#111C2B', border: `1px solid ${C.border}`, borderRadius: 6, color: '#fff', fontFamily: MONO, fontSize: '0.8rem', padding: '8px 10px', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontFamily: MONO, fontSize: '0.6rem', color: C.muted, textTransform: 'uppercase', letterSpacing: '1px', marginBottom: 5 }}>Description</label>
                  <input value={seqPanel.description} onChange={e => setSeqPanel(p => p && ({ ...p, description: e.target.value }))}
                    placeholder="Optional description"
                    style={{ width: '100%', background: '#111C2B', border: `1px solid ${C.border}`, borderRadius: 6, color: '#fff', fontFamily: MONO, fontSize: '0.8rem', padding: '8px 10px', boxSizing: 'border-box' }} />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <Btn accent onClick={saveSequence} disabled={seqSaving}>{seqSaving ? 'Saving…' : seqPanel.id ? 'Save' : 'Create'}</Btn>
                <Btn onClick={() => setSeqPanel(null)}>Cancel</Btn>
              </div>
            </div>
          )}

          {seqLoading && sequences.length === 0 && (
            <div style={{ padding: '40px 0', textAlign: 'center', color: C.muted, fontFamily: MONO, fontSize: '0.8rem' }}>⟳ Loading sequences…</div>
          )}
          {!seqLoading && sequences.length === 0 && !seqPanel && (
            <div style={{ padding: '40px 0', textAlign: 'center', color: C.muted, fontFamily: MONO, fontSize: '0.8rem' }}>No sequences yet. Click "+ New Sequence" to get started.</div>
          )}

          {sequences.map(seq => {
            const isExpanded = expanded.has(seq.id);
            return (
              <div key={seq.id} style={card}>
                {/* Sequence header */}
                <div style={{ padding: '14px 20px', display: 'flex', alignItems: 'center', gap: 12, borderBottom: isExpanded ? `1px solid ${C.border}` : 'none' }}>
                  <button onClick={() => setExpanded(prev => { const n = new Set(prev); n.has(seq.id) ? n.delete(seq.id) : n.add(seq.id); return n; })}
                    style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: C.muted, fontSize: '0.75rem', padding: '0 2px', lineHeight: 1 }}>
                    {isExpanded ? '▼' : '▶'}
                  </button>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <strong style={{ color: '#fff' }}>{seq.name}</strong>
                      <Pill label={seq.is_active ? 'Active' : 'Paused'} color={seq.is_active ? C.green : C.muted} />
                      <span style={{ fontFamily: MONO, fontSize: '0.62rem', color: C.muted }}>{seq.steps.length} step{seq.steps.length !== 1 ? 's' : ''}</span>
                    </div>
                    {seq.description && <div style={{ fontSize: '0.75rem', color: C.muted, marginTop: 2 }}>{seq.description}</div>}
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <Btn small onClick={() => toggleActive(seq.id, seq.is_active)}>{seq.is_active ? 'Pause' : 'Activate'}</Btn>
                    <Btn small onClick={() => { setExpanded(p => new Set([...p, seq.id])); setSeqPanel({ id: seq.id, name: seq.name, description: seq.description ?? '' }); }}>Edit</Btn>
                    <Btn small onClick={() => openNewStep(seq)}>+ Step</Btn>
                    <button onClick={() => deleteSequence(seq.id, seq.name)} style={{ background: 'transparent', border: `1px solid ${C.red}40`, borderRadius: 5, cursor: 'pointer', color: C.red, fontFamily: MONO, fontSize: '0.62rem', padding: '3px 8px' }}>Del</button>
                  </div>
                </div>

                {/* Steps table */}
                {isExpanded && (
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr>
                        <th style={{ ...th, width: 40 }}>#</th>
                        <th style={th}>Step Name</th>
                        <th style={th}>Subject</th>
                        <th style={{ ...th, width: 140 }}>Schedule</th>
                        <th style={{ ...th, width: 180 }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {seq.steps.length === 0 && (
                        <tr><td colSpan={5} style={{ ...td, textAlign: 'center', color: C.muted, fontFamily: MONO }}>No steps yet — click "+ Step" to add one.</td></tr>
                      )}
                      {seq.steps.map(step => (
                        <tr key={step.id}>
                          <td style={{ ...td, fontFamily: MONO, color: C.muted, fontWeight: 700 }}>{step.step_order + 1}</td>
                          <td style={td}><strong style={{ color: '#fff' }}>{step.name}</strong></td>
                          <td style={{ ...td, fontSize: '0.75rem', color: C.muted, maxWidth: 200 }}>
                            <span title={step.subject}>{step.subject.length > 50 ? step.subject.slice(0, 50) + '…' : step.subject || '—'}</span>
                          </td>
                          <td style={{ ...td, fontFamily: MONO, fontSize: '0.68rem', color: C.muted }}>
                            {step.delay_days !== null ? `Day +${step.delay_days}` : step.scheduled_at ? fmtDate(step.scheduled_at) : '—'}
                          </td>
                          <td style={td}>
                            <div style={{ display: 'flex', gap: 5 }}>
                              <Btn small onClick={() => openEditStep(seq, step)}>Edit</Btn>
                              <Btn small onClick={() => setSchedModal({ step_id: step.id, step_name: step.name, sequence_name: seq.name })}>Schedule</Btn>
                              <button onClick={() => deleteStep(step.id, step.name)} style={{ background: 'transparent', border: `1px solid ${C.red}40`, borderRadius: 5, cursor: 'pointer', color: C.red, fontFamily: MONO, fontSize: '0.62rem', padding: '3px 8px' }}>Del</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ── Send Log tab ── */}
      {tab === 'log' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div style={{ fontFamily: MONO, fontSize: '0.65rem', color: C.muted }}>
              {logs.length} entr{logs.length !== 1 ? 'ies' : 'y'} · {pendingCount} pending
            </div>
            <Btn onClick={() => fetchLogs(logFilter)}>↻ Refresh</Btn>
          </div>

          <div style={card}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={th}>Recipient</th>
                  <th style={th}>Sequence › Step</th>
                  <th style={{ ...th, width: 90 }}>Status</th>
                  <th style={{ ...th, width: 160 }}>Scheduled</th>
                  <th style={{ ...th, width: 160 }}>Sent At</th>
                  <th style={{ ...th, width: 100 }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {logLoading && logs.length === 0 && (
                  <tr><td colSpan={6} style={{ ...td, textAlign: 'center', fontFamily: MONO, color: C.muted }}>⟳ Loading…</td></tr>
                )}
                {!logLoading && logs.length === 0 && (
                  <tr><td colSpan={6} style={{ ...td, textAlign: 'center', fontFamily: MONO, color: C.muted }}>No log entries yet.</td></tr>
                )}
                {logs.map(log => (
                  <tr key={log.id}>
                    <td style={td}>
                      <div style={{ color: '#fff', fontWeight: 500 }}>{log.recipient_name || log.recipient_email}</div>
                      {log.recipient_name && <div style={{ fontFamily: MONO, fontSize: '0.65rem', color: C.muted }}>{log.recipient_email}</div>}
                    </td>
                    <td style={{ ...td, fontSize: '0.75rem' }}>
                      <span style={{ color: C.muted }}>{log.sequence_name}</span>
                      <span style={{ color: C.muted }}> › </span>
                      <span style={{ color: C.text }}>{log.step_name}</span>
                    </td>
                    <td style={td}>
                      <Pill label={log.status} color={log.status === 'sent' ? C.green : log.status === 'failed' ? C.red : C.amber} />
                    </td>
                    <td style={{ ...td, fontFamily: MONO, fontSize: '0.68rem', color: C.muted }}>{fmtDate(log.scheduled_at)}</td>
                    <td style={{ ...td, fontFamily: MONO, fontSize: '0.68rem', color: C.muted }}>{fmtDate(log.sent_at)}</td>
                    <td style={td}>
                      {(log.status === 'pending' || log.status === 'failed') && (
                        <Btn small accent onClick={() => sendNow(log.id)} disabled={sendingId === log.id}>
                          {sendingId === log.id ? '⟳' : 'Send'}
                        </Btn>
                      )}
                      {log.status === 'sent' && <span style={{ fontFamily: MONO, fontSize: '0.6rem', color: C.green }}>✓ Sent</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {logs.some(l => l.error_message) && (
            <div style={{ marginTop: 16 }}>
              {logs.filter(l => l.error_message).map(l => (
                <div key={l.id} style={{ padding: '8px 12px', background: `${C.red}10`, border: `1px solid ${C.red}30`, borderRadius: 6, fontFamily: MONO, fontSize: '0.65rem', color: C.red, marginBottom: 4 }}>
                  {l.recipient_email} › {l.step_name}: {l.error_message}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
