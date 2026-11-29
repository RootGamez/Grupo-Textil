import { WhatsAppIcon } from "@/components/fabric/icons";
import { WovenButton } from "@/components/fabric/WovenButton";
import { siteConfig } from "@/lib/siteConfig";

export function FinalCta() {
  return (
    <section aria-labelledby="cta-title" className="tx-blanca py-10 md:py-14">
      <div className="container-fa">
        <div className="tx-denim on-dark cosido relieve mx-auto max-w-[760px] px-5 py-10 text-center text-white md:py-14" style={{ ["--r" as string]: "16px", ["--si" as string]: "8px" }}>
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
      </div>
    </section>
  );
}
