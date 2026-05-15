import { SupabaseClient } from '@supabase/supabase-js';

export function makeCouponCode(bizName: string): string {
  const ini = (bizName || 'MY')
    .trim()
    .split(/\s+/)
    .map(w => w[0] ?? '')
    .join('')
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 2)
    .padEnd(2, 'X');
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `PMMY-${ini}${rand}`;
}

export async function generateUniqueCode(
  supabase: SupabaseClient,
  bizName: string,
  maxAttempts = 5,
): Promise<string> {
  for (let i = 0; i < maxAttempts; i++) {
    const code = makeCouponCode(bizName);
    const { count } = await supabase
      .from('deals')
      .select('id', { count: 'exact', head: true })
      .eq('coupon_code', code);
    if ((count ?? 0) === 0) return code;
  }
  // Extremely unlikely fallback: append timestamp suffix
  return `PMMY-XX${Date.now().toString(36).toUpperCase().slice(-4)}`;
}

export const REDEMPTION_URL = (code: string) =>
  `${process.env.NEXT_PUBLIC_APP_URL || 'https://pmmyrelaunch.vercel.app'}/r/${code}`;
