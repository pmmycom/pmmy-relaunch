import Stripe from 'stripe';

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error('Missing STRIPE_SECRET_KEY environment variable');
}

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: '2026-03-25.dahlia',
});

export const PLAN_PRICES: Record<'basic' | 'premium', string> = {
  basic:   process.env.STRIPE_PRICE_BASIC!,
  premium: process.env.STRIPE_PRICE_PREMIUM!,
};

export const PLAN_NAMES: Record<string, 'free' | 'basic' | 'premium'> = {};

// Populated at runtime from price IDs
export function planFromPriceId(priceId: string): 'free' | 'basic' | 'premium' {
  if (priceId === process.env.STRIPE_PRICE_BASIC)   return 'basic';
  if (priceId === process.env.STRIPE_PRICE_PREMIUM) return 'premium';
  return 'free';
}
