import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase';
import { Resend } from 'resend';

const MANAGER_EMAILS = ['jmerb00@gmail.com', 'archiegcimafranca@gmail.com'];
const FROM_EMAIL = process.env.NEXT_PUBLIC_FROM_EMAIL ?? 'noreply@pmmy.com';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, shop_name, shop_url, email, description } = body;

    if (!name || !shop_name || !email) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const supabase = getSupabaseServiceClient();

    const { error: insertError } = await supabase
      .from('founding_vendor_applications')
      .insert({ name, shop_name, shop_url: shop_url || null, email, description: description || null });

    if (insertError) throw insertError;

    // Send notification email to manager
    if (process.env.RESEND_API_KEY) {
      try {
        const resend = new Resend(process.env.RESEND_API_KEY);
        await resend.emails.send({
          from: FROM_EMAIL,
          to: MANAGER_EMAILS,
          subject: `New Founding Vendor Application — ${shop_name}`,
          html: `
            <h2>New Founding Vendor Application</h2>
            <table style="border-collapse:collapse;width:100%">
              <tr><td style="padding:8px;font-weight:bold">Name</td><td style="padding:8px">${name}</td></tr>
              <tr><td style="padding:8px;font-weight:bold">Shop Name</td><td style="padding:8px">${shop_name}</td></tr>
              <tr><td style="padding:8px;font-weight:bold">Shop URL</td><td style="padding:8px">${shop_url || '—'}</td></tr>
              <tr><td style="padding:8px;font-weight:bold">Email</td><td style="padding:8px">${email}</td></tr>
              <tr><td style="padding:8px;font-weight:bold">Description</td><td style="padding:8px">${description || '—'}</td></tr>
            </table>
          `,
        });
      } catch (emailError) {
        // Log but don't fail — application is already saved
        console.error('[founders/apply] email send failed:', emailError);
      }
    } else {
      console.log(`[founders/apply] New application from ${name} <${email}> — ${shop_name} (would notify: ${MANAGER_EMAILS.join(', ')})`);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[founders/apply] error:', error);
    return NextResponse.json({ error: 'Failed to submit application' }, { status: 500 });
  }
}
