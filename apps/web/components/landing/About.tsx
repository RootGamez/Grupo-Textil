import { Appear, Stagger, StaggerItem } from "@/components/motion/Appear";
import { VALUES } from "@/lib/landingContent";
import { Icon } from "./Icon";

const FRAME_STYLE = { ["--r" as string]: "12px", ["--thread" as string]: "rgba(10,106,168,.45)" };

export function About() {
  return (
    <section id="nosotros" aria-labelledby="nosotros-title" className="container-fa py-12 md:py-16">
      <div className="grid items-center gap-8 md:grid-cols-2 md:gap-12">
        <Appear className="grid gap-2.5">
          <figure className="cosido relieve m-0 border border-[var(--line)] bg-white p-1.5" style={FRAME_STYLE}>
            <img
              src="/img/taller-maquina.jpg"
              alt="Costurero trabajando en una máquina industrial junto a una ventana"
              width={1400}
              height={933}
              loading="lazy"
              decoding="async"
              className="aspect-[16/10] w-full rounded-lg object-cover"
            />
          </figure>
          <figure className="cosido relieve m-0 border border-[var(--line)] bg-white p-1.5" style={FRAME_STYLE}>
            <img
              src="/img/manos-costura.jpg"
              alt="Primer plano de manos guiando una tela en una máquina de coser"
              width={1400}
              height={933}
              loading="lazy"
              decoding="async"
              className="aspect-[16/7] w-full rounded-lg object-cover"
            />
          </figure>
        </Appear>

        <Appear>
          <p className="m-0 font-head text-[14px] font-bold uppercase tracking-[.16em] text-[var(--blue-d)]">04 · Nosotros</p>
          <h2 id="nosotros-title" className="m-0 mb-3 font-head text-[34px] font-extrabold uppercase leading-none text-[var(--navy)] md:text-[48px]">
            Una historia familiar cosida a mano
          </h2>
          <p className="mb-3 text-[17px] leading-relaxed text-[var(--ink)]">
            Somos F&amp;A Grupo Textil, una empresa familiar con más de 20 años de trayectoria en el rubro textil. Una
            historia de esfuerzo, dedicación y pasión por la confección que se transmite de generación en generación.
          </p>
          <p className="mb-5 text-[17px] leading-relaxed text-[var(--ink)]">
            Detrás de cada prenda hay una familia que sigue creciendo y vistiendo nuevas generaciones.
          </p>
          <p className="hand mb-5 -rotate-1 text-[26px] leading-tight text-[var(--navy)]">¡Tú imaginas, nosotros lo hacemos realidad!</p>

          <Stagger as="ul" className="m-0 grid list-none gap-2.5 p-0 min-[480px]:grid-cols-3 md:grid-cols-1 lg:grid-cols-3">
            {VALUES.map((v) => (
              <StaggerItem key={v.title} className="flex items-center gap-3 rounded-lg border-2 border-dashed border-[var(--navy)]/45 bg-white px-3 py-3 text-[15px] font-semibold text-[var(--ink)]">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--navy)] text-white">
                  <Icon name={v.icon} className="size-5" />
                </span>
                {v.title}
              </StaggerItem>
            ))}
          </Stagger>
        </Appear>
      </div>
    </section>
  );
}
