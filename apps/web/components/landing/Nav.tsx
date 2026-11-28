import { LogoPatch } from "@/components/fabric/LogoPatch";
import { WovenButton } from "@/components/fabric/WovenButton";

export function Nav() {
  return (
    <header className="tx-denim on-dark">
      <div className="container-fa ruedo flex items-center justify-between py-3 pb-[18px]" style={{ ["--seam" as string]: "rgba(255,255,255,.9)" }}>
        <a href="#inicio" className="flex items-center gap-2.5 text-white no-underline" aria-label="F&A Grupo Textil, inicio">
          <LogoPatch />
          <span>
            <strong className="block font-head text-[19px] font-extrabold uppercase leading-none tracking-[.06em]">
              F&amp;A Textil
            </strong>
            <small className="block font-head text-[12px] uppercase tracking-[.16em] text-[#e3f2fc]">
              Grupo textil · Pisco
            </small>
          </span>
        </a>
        <WovenButton href="/cotizacion/" variant="blanca" mini>
          Cotizar
        </WovenButton>
      </div>
    </header>
  );
}
