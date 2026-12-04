import { WhatsAppIcon } from "@/components/fabric/icons";
import { WovenButton } from "@/components/fabric/WovenButton";
import { siteConfig } from "@/lib/siteConfig";
import { CatalogLink } from "./CatalogLink";

export function FinalCta() {
  return (
    <section aria-labelledby="cta-title" className="tx-blanca py-10 md:py-14">
      <div className="container-fa">
        <div className="tx-denim on-dark cosido relieve mx-auto max-w-[760px] px-5 py-10 text-center text-white md:py-14" style={{ ["--r" as string]: "16px", ["--si" as string]: "8px" }}>
        <h2 id="cta-title" className="m-0 mb-2 font-head text-[36px] font-extrabold uppercase leading-none md:text-[56px]">
          ¿Tienes una idea?
        </h2>
        <p className="mx-auto mb-6 max-w-[40ch] text-[18px] text-[#eaf5fd]">
          Mira los modelos y arma tu cotización, o cuéntanosla y te ayudamos a convertirla en una prenda.
        </p>
        <div className="mx-auto flex max-w-[560px] flex-col gap-3 min-[480px]:flex-row">
          <CatalogLink variant="blanca" block>
            Ver catálogo
          </CatalogLink>
          <WovenButton href={siteConfig.whatsapp.url} external variant="denim" block>
            <WhatsAppIcon /> Escribir por WhatsApp
          </WovenButton>
        </div>
        </div>
      </div>
    </section>
  );
}
