import { siteConfig } from "@/lib/siteConfig";

export function Footer() {
  return (
    <footer className="tx-deep on-dark">
      <div
        className="container-fa foot ruedo ruedo-top py-[22px] pb-[18px] text-[14px] text-[#cfe0f1]"
        style={{ ["--seam" as string]: "rgba(244,196,48,.9)" }}
      >
        <div className="pt-3">
          <b>{siteConfig.fullName}</b>
          <p className="m-0">{siteConfig.tagline}</p>
          <p className="m-0 mt-2 text-[13px] text-[#b9d3ea]">
            Pisco, Ica · Mercado de Pisco y San Clemente · RUC {siteConfig.ruc}
          </p>
        </div>
      </div>
    </footer>
  );
}
