import Link from 'next/link';
import { APP_ROUTES } from '@/lib/constants';

export function EtsyStrip() {
  return (
    <div className="etsy-strip reveal">
      <div className="etsy-text">
        <div className="etsy-eyebrow">🏪 Etsy Sellers</div>
        <div className="etsy-h">Your shop is ready.<br />Now let&apos;s get your first sale.</div>
        <div className="etsy-sub">PMMY drives local buyers to your Etsy listings — for free. 4 months of Premium included for early sign-ups.</div>
      </div>
      <Link href={APP_ROUTES.SIGNUP} className="etsy-cta">Connect My Etsy Shop →</Link>
    </div>
  );
}
