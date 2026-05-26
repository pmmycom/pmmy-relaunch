import { Navigation } from '@/components/Navigation';
import { VisitTracker } from '@/components/VisitTracker';
import { Hero } from '@/components/Hero';
import { TrustBar } from '@/components/TrustBar';
import { Categories } from '@/components/Categories';
import { HowItWorks } from '@/components/HowItWorks';
import { Deals } from '@/components/Deals';
import { EtsyStrip } from '@/components/EtsyStrip';
import { VendorCTA } from '@/components/VendorCTA';
import { Footer } from '@/components/Footer';
import { ScrollReveal } from '@/components/ScrollReveal';

export default function Home() {
  return (
    <main className="w-full">
      <ScrollReveal />
      <VisitTracker page="home" />
      <Navigation />
      <Hero />
      <TrustBar />
      <Categories />
      <HowItWorks />
      <Deals />
      <EtsyStrip />
      <VendorCTA />
      <Footer />
    </main>
  );
}
