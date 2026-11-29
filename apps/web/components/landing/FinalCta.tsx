import { WhatsAppIcon } from "@/components/fabric/icons";
import { WovenButton } from "@/components/fabric/WovenButton";
import { siteConfig } from "@/lib/siteConfig";

export function FinalCta() {
  return (
    <section aria-labelledby="cta-title" className="tx-denim picado-tb text-white">
      <div className="container-fa py-12 text-center md:py-16">
        <h2 id="cta-title" className="m-0 mb-2 font-head text-[36px] font-extrabold uppercase leading-none md:text-[56px]">
          ¿Tienes una idea?
        </h2>
        <p className="mx-auto mb-6 max-w-[40ch] text-[18px] text-[#eaf5fd]">Cuéntanosla y te ayudamos a convertirla en una prenda.</p>
        <div className="mx-auto max-w-[360px]">
          <WovenButton href={siteConfig.whatsapp.url} external variant="blanca" block>
            <WhatsAppIcon /> Cotizar por WhatsApp
          </WovenButton>
        </div>
      </div>
    </section>
  );
}
