import { z } from 'zod';

/* ── Shared primitives ────────────────────────────────────────────── */

const discountType = z.enum(['percent', 'fixed', 'bogo', 'free_item']);
const couponStyle  = z.enum(['bold', 'minimal', 'playful', 'elegant']).optional();

/* ── Deal schemas ─────────────────────────────────────────────────── */

export const DealCreateSchema = z.object({
  title:           z.string().trim().min(3, 'Title too short').max(120),
  description:     z.string().trim().max(500).nullish(),
  discount_type:   discountType.default('fixed'),
  discount_value:  z.number().min(0).max(100_000),
  coupon_code:     z.string().trim().min(3).max(40).regex(/^[A-Z0-9\-]+$/i, 'Letters, numbers, hyphens only').optional(),
  category:        z.string().trim().max(60).nullish(),
  time_start_hour: z.number().int().min(0).max(23).nullish(),
  time_end_hour:   z.number().int().min(0).max(23).nullish(),
  expires_at:      z.string().datetime({ offset: true }).nullish(),
  is_active:       z.boolean().default(true),
  source:          z.string().max(20).optional(),
  coupon_style:    couponStyle,
  destination_url: z.string().url('Must be a valid URL').max(500).nullish(),
});

export const DealPatchSchema = DealCreateSchema.partial().extend({
  coupon_code: z.string().trim().min(3).max(40).optional(),
});

export type DealCreate = z.infer<typeof DealCreateSchema>;
export type DealPatch  = z.infer<typeof DealPatchSchema>;

/* ── Vendor profile ───────────────────────────────────────────────── */

export const VendorPatchSchema = z.object({
  business_name:  z.string().trim().min(2).max(100).optional(),
  category:       z.string().trim().max(60).nullish(),
  description:    z.string().trim().max(1000).nullish(),
  website:        z.string().url('Must be a valid URL').max(500).nullish(),
  phone:          z.string().trim().max(20).nullish(),
  zip_code:       z.string().trim().max(10).nullish(),
  location_lat:   z.number().min(-90).max(90).nullish(),
  location_lng:   z.number().min(-180).max(180).nullish(),
  avatar_url:     z.string().url().max(500).nullish(),
  social_instagram: z.string().trim().max(100).nullish(),
  social_facebook:  z.string().trim().max(100).nullish(),
  social_tiktok:    z.string().trim().max(100).nullish(),
}).refine(obj => Object.keys(obj).length > 0, { message: 'At least one field required' });

export type VendorPatch = z.infer<typeof VendorPatchSchema>;

/* ── Coupon generate ──────────────────────────────────────────────── */

export const CouponGenerateSchema = z.object({
  business_name: z.string().trim().max(100).optional(),
  prefix:        z.string().trim().max(6).regex(/^[A-Z0-9]*$/i).optional(),
});

/* ── Redemption ───────────────────────────────────────────────────── */

export const RedemptionPostSchema = z.object({
  coupon_code: z.string().trim().min(3).max(40),
  method:      z.enum(['qr', 'link']).default('link'),
  user_agent:  z.string().max(500).optional(),
});
