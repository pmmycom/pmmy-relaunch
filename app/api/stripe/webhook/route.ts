import { NextRequest, NextResponse } from 'next/server';
import { stripe, planFromPriceId } from '@/lib/stripe';
import { getSupabaseServiceClient } from '@/lib/supabase';
import Stripe from 'stripe';

export async function POST(request: NextRequest) {
  const body = await request.text();
  const sig  = request.headers.get('stripe-signature');

  if (!sig || !process.env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json({ error: 'Missing signature or webhook secret' }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error('[Stripe Webhook] Signature verification failed:', err);
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  const supabase = getSupabaseServiceClient();

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.mode !== 'subscription') break;

        const vendorId = session.metadata?.vendor_id;
        const plan     = session.metadata?.plan as 'basic' | 'premium' | undefined;
        if (!vendorId || !plan) break;

        await supabase
          .from('vendors')
          .update({ subscription_tier: plan })
          .eq('id', vendorId);

        console.log(`[Webhook] checkout.session.completed → vendor ${vendorId} → ${plan}`);
        break;
      }

      case 'customer.subscription.updated': {
        const sub = event.data.object as Stripe.Subscription;
        const priceId = sub.items.data[0]?.price.id;
        const plan = planFromPriceId(priceId);

        // Find vendor by stripe_customer_id
        const customerId = sub.customer as string;
        await supabase
          .from('vendors')
          .update({ subscription_tier: plan })
          .eq('stripe_customer_id', customerId);

        console.log(`[Webhook] subscription.updated → customer ${customerId} → ${plan}`);
        break;
      }

      case 'customer.subscription.deleted': {
        const sub = event.data.object as Stripe.Subscription;
        const customerId = sub.customer as string;

        await supabase
          .from('vendors')
          .update({ subscription_tier: 'free' })
          .eq('stripe_customer_id', customerId);

        console.log(`[Webhook] subscription.deleted → customer ${customerId} → free`);
        break;
      }

      default:
        // Unhandled event type — ignore
        break;
    }
  } catch (err) {
    console.error('[Stripe Webhook] Handler error:', err);
    return NextResponse.json({ error: 'Webhook handler error' }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
