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

// GET — all sequences with their steps
export async function GET(req: NextRequest) {
  if (!verifyAdmin(req)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const db = getSupabase();

  const { data, error } = await db
    .from('email_sequences')
    .select(`id, name, description, is_active, created_at,
             email_steps (id, sequence_id, step_order, name, subject, body_html, delay_days, scheduled_at, created_at)`)
    .order('created_at', { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const sequences = (data ?? []).map((s: Record<string, unknown>) => ({
    ...s,
    steps: ((s.email_steps as unknown[]) ?? []).sort(
      (a, b) => (a as { step_order: number }).step_order - (b as { step_order: number }).step_order
    ),
  }));

  return NextResponse.json({ sequences });
}

// POST — create sequence
export async function POST(req: NextRequest) {
  if (!verifyAdmin(req)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const { name, description } = await req.json();
  if (!name?.trim()) return NextResponse.json({ error: 'Name required' }, { status: 400 });

  const { data, error } = await getSupabase()
    .from('email_sequences')
    .insert({ name: name.trim(), description: description?.trim() || null })
    .select().single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ sequence: data }, { status: 201 });
}

// PATCH — update sequence
export async function PATCH(req: NextRequest) {
  if (!verifyAdmin(req)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const { id, name, description, is_active } = await req.json();
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

  const updates: Record<string, unknown> = {};
  if (name !== undefined)        updates.name        = name.trim();
  if (description !== undefined) updates.description = description?.trim() || null;
  if (is_active !== undefined)   updates.is_active   = is_active;

  const { error } = await getSupabase().from('email_sequences').update(updates).eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}

// DELETE — remove sequence (steps cascade)
export async function DELETE(req: NextRequest) {
  if (!verifyAdmin(req)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const { id } = await req.json();
  const { error } = await getSupabase().from('email_sequences').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
