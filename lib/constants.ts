// PMMY Color Scheme
export const COLORS = {
  navy: '#050F1E',
  'navy-2': '#0A1F38',
  teal: '#0D9488',
  'teal-2': '#14B8A6',
  'teal-3': '#5EEAD4',
  amber: '#F59E0B',
  'amber-2': '#FCD34D',
  white: '#FFFFFF',
  off: '#F0F4F8',
  text: '#1E293B',
  muted: '#64748B',
  border: '#E2E8F0',
};

// Category gradients for coupon banners
export const CATEGORY_GRADIENTS = {
  restaurant: {
    from: '#C0392B',
    to: '#E74C3C',
    emoji: '🍕',
    label: 'Restaurant',
  },
  retail: {
    from: '#4C1D95',
    to: '#7C3AED',
    emoji: '👗',
    label: 'Retail',
  },
  service: {
    from: '#0F766E',
    to: '#14B8A6',
    emoji: '✂️',
    label: 'Service',
  },
  grocery: {
    from: '#15803D',
    to: '#22C55E',
    emoji: '🥦',
    label: 'Grocery',
  },
};

// API endpoints
export const API_ROUTES = {
  SIGNUP: '/api/auth/signup',
  LOGIN: '/api/auth/login',
  LOGOUT: '/api/auth/logout',
  FORGOT_PASSWORD: '/api/auth/forgot-password',
  VERIFY_EMAIL: '/api/auth/verify-email',
};

// App routes
export const APP_ROUTES = {
  HOME: '/',
  SIGNIN: '/auth/login',
  LOGOUT: '/auth/logout', 
  SIGNUP: '/auth/signup',
  FORGOT_PASSWORD: '/auth/forgot-password',
  VERIFY_EMAIL: '/auth/verify-email',
  CALLBACK: '/auth/callback',
  RESET_PASSWORD: '/auth/reset-password',
  DASHBOARD: '/vendors/dashboard',
  SETTINGS: '/vendors/settings',
};

// Trust Bar Stats
export const TRUST_STATS = [
  { id: 't1', value: 500, label: 'Local Businesses', suffix: '+' },
  { id: 't2', value: 2400, label: 'Active Deals', suffix: '+' },
  { id: 't3', value: 0, label: 'Cost to Businesses', prefix: '$' },
  { id: 't4', value: 12, label: 'Coupons Redeemed', suffix: 'K+' },
];

// Categories for deals
export const DEAL_CATEGORIES = [
  {
    icon: '🍽️',
    name: 'Restaurants',
    count: 284,
    type: 'restaurant',
  },
  {
    icon: '🛍️',
    name: 'Retail & Clothing',
    count: 156,
    type: 'retail',
  },
  {
    icon: '🔧',
    name: 'Services',
    count: 98,
    type: 'service',
  },
  {
    icon: '🥦',
    name: 'Groceries & Produce',
    count: 72,
    type: 'grocery',
  },
];

// Featured deals
export const FEATURED_DEALS = [
  {
    id: 'deal-1',
    business: "Mario's Pizzeria",
    category: 'Italian',
    type: 'restaurant',
    title: 'Lunch Special — Any Slice + Drink',
    discount: '30% OFF',
    badge: 'Today Only',
    time: '⏱ Valid 11am–3pm',
  },
  {
    id: 'deal-2',
    business: 'Dahlia Boutique',
    category: 'Fashion',
    type: 'retail',
    title: 'Clearance Sale — All Summer Items',
    discount: '50% OFF',
    badge: 'Weekend',
    time: '⏱ This weekend only',
  },
  {
    id: 'deal-3',
    business: 'Cuts & Style',
    category: 'Salon',
    type: 'service',
    title: 'First-Time Visit — Haircut & Style',
    discount: '$15 OFF',
    badge: 'New Customers',
    time: '⏱ New customers only',
  },
];

// How it works steps
export const HOW_IT_WORKS = [
  {
    num: '01',
    title: 'Sign Up Free in 2 Minutes',
    desc: 'Enter your business name, category, and your best deal. No design skills or credit card required. Ever.',
  },
  {
    num: '02',
    title: 'AI Generates Your Coupon',
    desc: 'Our AI writes your headline, tagline, and coupon code in under 60 seconds — then publishes it live to the PMMY deals feed.',
  },
  {
    num: '03',
    title: 'Customers Find & Redeem',
    desc: 'Nearby buyers find your deal, scan the QR code, and walk in — or click through to your Etsy shop. You track every redemption free.',
  },
];

// Vendor perks
export const VENDOR_PERKS = [
  'Free AI coupon generator — professional results instantly',
  'Post your first deal in under 5 minutes',
  '4 months free Premium for early sign-ups',
  'Etsy & Shopify integration — sync your listings',
  'Real-time redemption analytics dashboard',
];

// Pricing tiers
export const PRICING_TIERS = [
  {
    tier: 'Free',
    price: 0,
    features: [
      '1 active deal at a time',
      '3 AI coupon generations/mo',
      'Etsy shop connection',
      'Basic analytics (7 days)',
    ],
  },
  {
    tier: 'Basic',
    price: 10,
    features: [
      'Unlimited active deals',
      '10 AI coupon generations/mo',
      'Etsy + Shopify sync',
      '30-day analytics',
      'Priority deal placement',
    ],
  },
  {
    tier: 'Premium',
    price: 20,
    featured: true,
    popular: true,
    features: [
      'Unlimited active deals',
      'Unlimited AI coupons',
      'All integrations',
      'Full analytics history',
      'Featured placement',
      'Push notifications',
    ],
  },
];

// Plan enforcement limits (used server-side and for UI display)
export const PLAN_LIMITS = {
  free:    { activeDeals: 1,        aiCouponsPerMonth: 3,        analyticsDays: 7   },
  basic:   { activeDeals: Infinity, aiCouponsPerMonth: 10,       analyticsDays: 30  },
  premium: { activeDeals: Infinity, aiCouponsPerMonth: Infinity, analyticsDays: 9999 },
} as const;
