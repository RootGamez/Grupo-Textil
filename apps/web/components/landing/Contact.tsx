import { WhatsAppIcon } from "@/components/fabric/icons";
import { WovenButton } from "@/components/fabric/WovenButton";
import { siteConfig } from "@/lib/siteConfig";
import { Icon, type IconName } from "./Icon";

interface ContactRow {
  icon: IconName;
  label: string;
  value: string;
  href?: string;
}

const ROWS: readonly ContactRow[] = [
  { icon: "phone", label: "Teléfono y WhatsApp", value: siteConfig.phone, href: siteConfig.phoneHref },
  { icon: "pin", label: "Dónde estamos", value: "Pisco y San Clemente, Ica" },
  { icon: "file", label: "RUC", value: siteConfig.ruc },
];

export function Contact() {
  return (
    <section id="contacto" aria-labelledby="contacto-title" className="container-fa py-12 md:py-16">
      <div className="grid gap-6 md:grid-cols-2 md:gap-10">
        <div>
          <p className="m-0 font-head text-[14px] font-bold uppercase tracking-[.16em] text-[var(--blue-d)]">06 · Contacto</p>
          <h2 id="contacto-title" className="m-0 mb-3 font-head text-[34px] font-extrabold uppercase leading-none text-[var(--navy)] md:text-[48px]">
            Estamos aquí para vestir tus ideas
          </h2>
          <p className="mb-5 text-[17px] text-[var(--ink)]">
            Escríbenos o llámanos y cuéntanos qué necesitas. Gracias por ser parte de nuestra historia.
          </p>
          <div className="flex flex-col gap-3 min-[480px]:flex-row">
            <WovenButton href={siteConfig.whatsapp.url} external>
              <WhatsAppIcon /> Escribir por WhatsApp
            </WovenButton>
            <WovenButton href={siteConfig.phoneHref} variant="hilo">
              <Icon name="phone" className="size-5" /> Llamar
            </WovenButton>
          </div>
        </div>

        <div className="grid gap-3">
          <ul
            className="cosido relieve m-0 grid list-none gap-3 border border-[var(--line)] bg-white p-4 md:p-5"
            style={{ ["--r" as string]: "12px", ["--thread" as string]: "rgba(10,106,168,.35)" }}
          >
            {ROWS.map((row) => (
              <li key={row.label} className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#cfeafb] text-[var(--navy)]">
                  <Icon name={row.icon} className="size-5" />
                </span>
                <span>
                  <b className="block font-head text-[13px] uppercase tracking-[.12em] text-[var(--muted)]">{row.label}</b>
                  {row.href ? (
                    <a href={row.href} className="text-[19px] font-bold text-[var(--navy)] no-underline">
                      {row.value}
                    </a>
                  ) : (
                    <span className="text-[17px] text-[var(--ink)]">{row.value}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>

          <ul className="m-0 grid list-none gap-2 p-0">
            {siteConfig.stalls.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 rounded-lg border-2 border-dashed border-[var(--navy)]/45 bg-white px-4 py-3">
                <span>
                  <b className="block text-[16px] text-[var(--navy)]">{s.place}</b>
                  <small className="text-[14px] text-[var(--ink)]">{s.note}</small>
                </span>
                <span className="rounded-full bg-[var(--navy)] px-3 py-1 font-head text-[13px] font-bold uppercase tracking-[.08em] text-white">
                  {s.kind}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
