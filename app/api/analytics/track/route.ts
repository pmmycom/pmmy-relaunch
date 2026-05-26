import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

export async function POST(request: NextRequest) {
  try {
    const { page, session_id } = await request.json();
    if (!page || typeof page !== 'string') {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    await supabase.from('site_visits').insert({
      page:       page.slice(0, 64),
      session_id: session_id ? String(session_id).slice(0, 64) : null,
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false });
  }
}
