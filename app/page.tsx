import { Navigation } from '@/components/Navigation';
import { Hero } from '@/components/Hero';
import { TrustBar } from '@/components/TrustBar';
import { Categories } from '@/components/Categories';
import { HowItWorks } from '@/components/HowItWorks';
import { Deals } from '@/components/Deals';
import { VendorCTA } from '@/components/VendorCTA';
import { Footer } from '@/components/Footer';

export default function Home() {
  return (
    <main className="w-full">
      <Navigation />
      <Hero />
      <TrustBar />
      <Categories />
      <HowItWorks />
      <Deals />
      <VendorCTA />
      <Footer />
    </main>
  );
}
