import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) return NextResponse.json({ categories: [] });

  const supabase = createClient(url, key);
  const { data, error } = await supabase
    .from('vendor_categories')
    .select('id, name, slug, parent_id, sort_order')
    .eq('is_hidden', false)
    .order('sort_order', { ascending: true })
    .order('name',       { ascending: true });

  if (error) return NextResponse.json({ categories: [] });

  const flat = data ?? [];
  const categories = flat
    .filter(r => !r.parent_id)
    .map(r => ({ ...r, subcategories: flat.filter(s => s.parent_id === r.id) }));

  return NextResponse.json({ categories });
}
