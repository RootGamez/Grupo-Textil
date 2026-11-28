import { Fabrics } from "@/components/landing/Fabrics";
import { FeaturedProducts } from "@/components/landing/FeaturedProducts";
import { Footer } from "@/components/landing/Footer";
import { Hero } from "@/components/landing/Hero";
import { Nav } from "@/components/landing/Nav";
import { QuoteTeaser } from "@/components/landing/QuoteTeaser";
import { Services } from "@/components/landing/Services";
import { Stalls } from "@/components/landing/Stalls";
import { Works } from "@/components/landing/Works";

export default function HomePage() {
  return (
    <div className="tx-linen min-h-dvh">
      <Nav />
      <main>
        <Hero />
        <Services />
        <FeaturedProducts />
        <QuoteTeaser />
        <Works />
        <Stalls />
        <Fabrics />
      </main>
      <Footer />
    </div>
  );
}
