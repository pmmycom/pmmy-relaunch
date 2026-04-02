import Link from 'next/link';
import { APP_ROUTES } from '@/lib/constants';

export function EtsyStrip() {
  return (
    <div
      className="reveal py-14 px-[5%] flex flex-wrap items-center justify-between gap-8"
      style={{ background: 'linear-gradient(135deg, #F1641E 0%, #E8540F 100%)' }}
    >
      <div>
        <div className="font-mono text-[0.68rem] text-white/60 uppercase tracking-widest mb-2">
          🏪 Etsy Sellers
        </div>
        <h3 className="font-display text-[1.9rem] text-white tracking-tight leading-tight mb-1.5">
          Your shop is ready.<br />Now let&apos;s get your first sale.
        </h3>
        <p className="text-[0.92rem] text-white/75">
          PMMY drives local buyers to your Etsy listings — for free. 4 months of Premium included for early sign-ups.
        </p>
      </div>
      <Link
        href={APP_ROUTES.SIGNUP}
        className="whitespace-nowrap bg-white text-[#E8540F] px-8 py-[0.88rem] rounded-lg font-display font-extrabold text-[0.95rem] transition-all duration-200 hover:bg-[#FEF2EE] hover:-translate-y-0.5 shadow-[0_4px_20px_rgba(0,0,0,0.2)]"
      >
        Connect My Etsy Shop →
      </Link>
    </div>
  );
}
