import { About } from "@/components/landing/About";
import { Contact } from "@/components/landing/Contact";
import { Embroidery } from "@/components/landing/Embroidery";
import { FinalCta } from "@/components/landing/FinalCta";
import { Footer } from "@/components/landing/Footer";
import { Hero } from "@/components/landing/Hero";
import { Nav } from "@/components/landing/Nav";
import { Products } from "@/components/landing/Products";
import { Services } from "@/components/landing/Services";
import { Stats } from "@/components/landing/Stats";
import { Steps } from "@/components/landing/Steps";
import { MobileActionBar } from "@/components/motion/MobileActionBar";
import { MotionProvider } from "@/components/motion/MotionProvider";
import { ScrollThread } from "@/components/motion/ScrollThread";
import { SeamDivider } from "@/components/motion/SeamDivider";

/**
 * Recorrido de la página: cada bloque es una pieza de tela distinta (blanca, denim, drill),
 * unidas por costuras. Los bloques claros se cosen con una aguja animada; los oscuros se
 * separan con borde picado.
 */
export default function HomePage() {
  return (
    <MotionProvider>
      <div className="tx-blanca min-h-dvh">
        <noscript>
          <style>{"[data-scrub]{opacity:1!important;transform:none!important}"}</style>
        </noscript>
        <ScrollThread />
        <Nav />
        <main className="overflow-x-clip">
          <Hero />
          <Stats />
          <SeamDivider />
          <About />
          <SeamDivider />
          <Services />
          <Embroidery />
          <Products />
          <Steps />
          <Contact />
          <FinalCta />
        </main>
        <Footer />
        <MobileActionBar />
      </div>
    </MotionProvider>
  );
}
