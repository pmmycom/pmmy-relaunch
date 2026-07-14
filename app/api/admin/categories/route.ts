import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'change-in-production';

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  );
}

function verifyAdmin(request: NextRequest): boolean {
  const token = request.cookies.get('pmmy-admin-session')?.value;
  if (!token) return false;
  try {
    const payload = jwt.verify(token, JWT_SECRET) as { role?: string };
    return payload.role === 'admin';
  } catch {
    return false;
  }
}

function toSlug(name: string) {
  return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

// GET — return all categories as a tree (top-level → subcategories)
export async function GET(request: NextRequest) {
  if (!verifyAdmin(request)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('vendor_categories')
    .select('id, name, slug, parent_id, is_hidden, sort_order, created_at')
    .order('sort_order', { ascending: true })
    .order('name',       { ascending: true });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const flat = data ?? [];
  // Build tree: top-level first, then nest subcategories
  const topLevel = flat.filter(r => !r.parent_id).map(r => ({
    ...r,
    subcategories: flat.filter(s => s.parent_id === r.id),
  }));

  return NextResponse.json({ categories: topLevel });
}

// POST — create category or subcategory
export async function POST(request: NextRequest) {
  if (!verifyAdmin(request)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { name, parent_id } = await request.json();
  if (!name?.trim()) return NextResponse.json({ error: 'Name is required' }, { status: 400 });

  // parent_id must be a top-level category (depth = 0) if provided
  if (parent_id) {
    const supabase = getSupabase();
    const { data: parent } = await supabase
      .from('vendor_categories')
      .select('parent_id')
      .eq('id', parent_id)
      .single();
    if (parent?.parent_id) {
      return NextResponse.json({ error: 'Subcategories cannot have their own subcategories (max 2 tiers)' }, { status: 400 });
    }
  }

  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('vendor_categories')
    .insert({ name: name.trim(), slug: toSlug(name), parent_id: parent_id ?? null })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ category: data }, { status: 201 });
}

// PATCH — update name and/or is_hidden
export async function PATCH(request: NextRequest) {
  if (!verifyAdmin(request)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { id, name, is_hidden } = await request.json();
  if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 });

  const updates: Record<string, string | boolean> = {};
  if (name !== undefined)      { updates.name = name.trim(); updates.slug = toSlug(name); }
  if (is_hidden !== undefined) { updates.is_hidden = is_hidden; }
  if (!Object.keys(updates).length) return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });

  const supabase = getSupabase();
  const { error } = await supabase.from('vendor_categories').update(updates).eq('id', id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}

// DELETE — remove a category (subcategories cascade)
export async function DELETE(request: NextRequest) {
  if (!verifyAdmin(request)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { id } = await request.json();
  if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 });

  const supabase = getSupabase();
  const { error } = await supabase.from('vendor_categories').delete().eq('id', id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
