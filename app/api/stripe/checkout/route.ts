import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { stripe, PLAN_PRICES } from '@/lib/stripe';

export async function POST(request: NextRequest) {
  try {
    const { plan } = await request.json();

    if (!plan || !['basic', 'premium'].includes(plan)) {
      return NextResponse.json({ error: 'Invalid plan' }, { status: 400 });
    }

    const priceId = PLAN_PRICES[plan as 'basic' | 'premium'];
    if (!priceId) {
      return NextResponse.json(
        { error: `STRIPE_PRICE_${plan.toUpperCase()} env var not set` },
        { status: 500 }
      );
    }

    // Get authenticated user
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

    // Get vendor record
    const { data: vendor } = await supabase
      .from('vendors')
      .select('id, stripe_customer_id')
      .eq('user_id', session.user.id)
      .maybeSingle();

    if (!vendor) {
      return NextResponse.json({ error: 'Vendor not found' }, { status: 404 });
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

    // Create or reuse Stripe customer
    let customerId = vendor.stripe_customer_id;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: session.user.email,
        metadata: { vendor_id: vendor.id, user_id: session.user.id },
      });
      customerId = customer.id;

      // Save customer ID to vendors table
      await supabase
        .from('vendors')
        .update({ stripe_customer_id: customerId })
        .eq('id', vendor.id);
    }

    // Create Checkout session
    const checkoutSession = await stripe.checkout.sessions.create({
      customer: customerId,
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${appUrl}/vendors/dashboard?billing=success&plan=${plan}`,
      cancel_url:  `${appUrl}/vendors/dashboard?billing=cancelled`,
      metadata: { vendor_id: vendor.id, plan },
      subscription_data: {
        metadata: { vendor_id: vendor.id, plan },
      },
    });

    return NextResponse.json({ url: checkoutSession.url });
  } catch (err) {
    console.error('[Stripe Checkout]', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Stripe error' },
      { status: 500 }
    );
  }
}
