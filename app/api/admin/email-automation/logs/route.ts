import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { Resend } from 'resend';
import jwt from 'jsonwebtoken';

const JWT_SECRET  = process.env.JWT_SECRET  || 'change-in-production';
const FROM_EMAIL  = process.env.NEXT_PUBLIC_FROM_EMAIL ?? 'noreply@pmmy.com';

function getSupabase() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
}
function verifyAdmin(req: NextRequest) {
  const token = req.cookies.get('pmmy-admin-session')?.value;
  if (!token) return false;
  try { return (jwt.verify(token, JWT_SECRET) as { role?: string }).role === 'admin'; }
  catch { return false; }
}

// GET — logs with step + sequence names, optional ?status= filter
export async function GET(req: NextRequest) {
  if (!verifyAdmin(req)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const status = req.nextUrl.searchParams.get('status');

  let query = getSupabase()
    .from('email_logs')
    .select(`id, recipient_email, recipient_name, status, scheduled_at, sent_at, error_message, created_at,
             email_steps (id, name, subject, body_html, email_sequences (id, name))`)
    .order('created_at', { ascending: false })
    .limit(200);

  if (status && status !== 'all') query = query.eq('status', status);

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const logs = (data ?? []).map((row: Record<string, unknown>) => {
    const step = row.email_steps as Record<string, unknown> | null;
    const seq  = step?.email_sequences as Record<string, unknown> | null;
    return {
      id:              row.id,
      recipient_email: row.recipient_email,
      recipient_name:  row.recipient_name ?? null,
      status:          row.status,
      scheduled_at:    row.scheduled_at ?? null,
      sent_at:         row.sent_at      ?? null,
      error_message:   row.error_message ?? null,
      created_at:      row.created_at,
      step_id:         step?.id        ?? null,
      step_name:       step?.name      ?? '—',
      step_subject:    step?.subject   ?? '',
      step_body:       step?.body_html ?? '',
      sequence_name:   seq?.name       ?? '—',
    };
  });

  return NextResponse.json({ logs });
}

// POST — schedule (create log entry) or send now
export async function POST(req: NextRequest) {
  if (!verifyAdmin(req)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const body = await req.json();

  // ── Schedule: create a pending log entry ─────────────────────────
  if (body.action === 'schedule') {
    const { step_id, recipient_email, recipient_name, scheduled_at } = body;
    if (!step_id || !recipient_email) return NextResponse.json({ error: 'step_id and recipient_email required' }, { status: 400 });

    const { data, error } = await getSupabase()
      .from('email_logs')
      .insert({ step_id, recipient_email, recipient_name: recipient_name || null, status: 'pending', scheduled_at: scheduled_at || null })
      .select().single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ log: data }, { status: 201 });
  }

  // ── Send now: send email via Resend + update log ──────────────────
  if (body.action === 'send') {
    const { log_id } = body;
    if (!log_id) return NextResponse.json({ error: 'log_id required' }, { status: 400 });

    const db = getSupabase();

    // Fetch log + step
    const { data: logRow, error: logErr } = await db
      .from('email_logs')
      .select(`id, recipient_email, recipient_name, email_steps (id, name, subject, body_html)`)
      .eq('id', log_id)
      .single();

    if (logErr || !logRow) return NextResponse.json({ error: 'Log entry not found' }, { status: 404 });

    const step = (logRow.email_steps as unknown) as { subject: string; body_html: string } | null;
    if (!step) return NextResponse.json({ error: 'Step not found' }, { status: 404 });

    const recipientName  = (logRow.recipient_name as string | null) ?? undefined;
    const recipientEmail = logRow.recipient_email as string;

    if (!process.env.RESEND_API_KEY) {
      console.log(`[email-automation] Would send to ${recipientEmail}: "${step.subject}"`);
      await db.from('email_logs').update({ status: 'sent', sent_at: new Date().toISOString(), error_message: null }).eq('id', log_id);
      return NextResponse.json({ success: true, note: 'No RESEND_API_KEY — marked as sent (dev mode)' });
    }

    try {
      const resend = new Resend(process.env.RESEND_API_KEY);
      await resend.emails.send({
        from: FROM_EMAIL,
        to:   recipientName ? `${recipientName} <${recipientEmail}>` : recipientEmail,
        subject: step.subject,
        html:    step.body_html,
      });
      await db.from('email_logs').update({ status: 'sent', sent_at: new Date().toISOString(), error_message: null }).eq('id', log_id);
      return NextResponse.json({ success: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Send failed';
      await db.from('email_logs').update({ status: 'failed', error_message: msg }).eq('id', log_id);
      return NextResponse.json({ error: msg }, { status: 500 });
    }
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}
