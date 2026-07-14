import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'change-in-production';

function getSupabase() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
}
function verifyAdmin(req: NextRequest) {
  const token = req.cookies.get('pmmy-admin-session')?.value;
  if (!token) return false;
  try { return (jwt.verify(token, JWT_SECRET) as { role?: string }).role === 'admin'; }
  catch { return false; }
}

// POST — create step
export async function POST(req: NextRequest) {
  if (!verifyAdmin(req)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const { sequence_id, name, subject, body_html, delay_days, scheduled_at, step_order } = await req.json();
  if (!sequence_id || !name?.trim()) return NextResponse.json({ error: 'sequence_id and name required' }, { status: 400 });

  const { data, error } = await getSupabase()
    .from('email_steps')
    .insert({
      sequence_id, name: name.trim(),
      subject: subject?.trim() ?? '',
      body_html: body_html ?? '',
      delay_days: delay_days ?? null,
      scheduled_at: scheduled_at || null,
      step_order: step_order ?? 0,
    })
    .select().single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ step: data }, { status: 201 });
}

// PATCH — update step
export async function PATCH(req: NextRequest) {
  if (!verifyAdmin(req)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const { id, name, subject, body_html, delay_days, scheduled_at, step_order } = await req.json();
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

  const updates: Record<string, unknown> = {};
  if (name         !== undefined) updates.name         = name.trim();
  if (subject      !== undefined) updates.subject      = subject.trim();
  if (body_html    !== undefined) updates.body_html    = body_html;
  if (delay_days   !== undefined) updates.delay_days   = delay_days;
  if (scheduled_at !== undefined) updates.scheduled_at = scheduled_at || null;
  if (step_order   !== undefined) updates.step_order   = step_order;

  const { error } = await getSupabase().from('email_steps').update(updates).eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}

// DELETE — remove step (logs cascade)
export async function DELETE(req: NextRequest) {
  if (!verifyAdmin(req)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const { id } = await req.json();
  const { error } = await getSupabase().from('email_steps').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
