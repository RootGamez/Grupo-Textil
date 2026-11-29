import { About } from "@/components/landing/About";
import { Contact } from "@/components/landing/Contact";
import { FinalCta } from "@/components/landing/FinalCta";
import { Footer } from "@/components/landing/Footer";
import { Hero } from "@/components/landing/Hero";
import { Nav } from "@/components/landing/Nav";
import { Products } from "@/components/landing/Products";
import { Services } from "@/components/landing/Services";
import { Stats } from "@/components/landing/Stats";
import { Steps } from "@/components/landing/Steps";

export default function HomePage() {
  return (
    <div className="tx-blanca min-h-dvh">
      <Nav />
      <main>
        <Hero />
        <Stats />
        <Services />
        <Products />
        <About />
        <Steps />
        <Contact />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
