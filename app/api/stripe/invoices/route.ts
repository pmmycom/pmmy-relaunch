import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { stripe } from '@/lib/stripe';

export async function GET(request: NextRequest) {
  try {
    const cookiesToSet: { name: string; value: string; options: object }[] = [];
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll: () => request.cookies.getAll(),
          setAll: (incoming) => incoming.forEach(c => cookiesToSet.push(c)),
        },
      }
    );

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: vendor } = await supabase
      .from('vendors')
      .select('stripe_customer_id, subscription_tier')
      .eq('user_id', session.user.id)
      .maybeSingle();

    if (!vendor) {
      return NextResponse.json({ error: 'Vendor not found' }, { status: 404 });
    }

    if (!vendor.stripe_customer_id) {
      return NextResponse.json({ invoices: [], paymentMethod: null });
    }

    // Fetch invoices
    const invoiceList = await stripe.invoices.list({
      customer: vendor.stripe_customer_id,
      limit: 12,
      status: 'paid',
    });

    // Fetch default payment method
    const customer = await stripe.customers.retrieve(vendor.stripe_customer_id) as import('stripe').Stripe.Customer;
    let paymentMethod: { brand: string; last4: string } | null = null;

    if (customer.invoice_settings?.default_payment_method) {
      const pm = await stripe.paymentMethods.retrieve(
        customer.invoice_settings.default_payment_method as string
      );
      if (pm.card) {
        paymentMethod = { brand: pm.card.brand, last4: pm.card.last4 };
      }
    }

    const invoices = invoiceList.data.map(inv => ({
      id:          inv.id,
      date:        new Date(inv.created * 1000).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' }),
      description: inv.lines.data[0]?.description || 'Subscription',
      amount:      `$${((inv.amount_paid || 0) / 100).toFixed(2)}`,
      status:      inv.status,
      pdf:         inv.invoice_pdf,
      hosted_url:  inv.hosted_invoice_url,
    }));

    return NextResponse.json({ invoices, paymentMethod });
  } catch (err) {
    console.error('[Stripe Invoices]', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Stripe error' },
      { status: 500 }
    );
  }
}
