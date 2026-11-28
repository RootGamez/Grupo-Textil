import { Cosido } from "@/components/fabric/Cosido";
import { fabricClass } from "@/components/fabric/fabrics";

// EJEMPLO: trabajos ilustrativos (sin fotos) hasta cargar los reales.
const WORKS = [
  { title: "Promo 2026", detail: "Polerones bordados", fabric: "drill" },
  { title: "Equipo", detail: "Camisetas sublimadas", fabric: "gingham" },
  { title: "Empresa", detail: "Polos con logo", fabric: "rib" },
] as const;

export function Works() {
  return (
    <section id="trabajos" aria-labelledby="trabajos-title" className="container-fa pb-8">
      <h2 id="trabajos-title" className="sec-title">
        Trabajos <small>hechos aquí</small>
      </h2>
      <ul className="m-0 grid max-w-3xl list-none grid-cols-3 gap-2.5 p-0 md:gap-5">
        {WORKS.map((w) => (
          <li key={w.title}>
            <figure className="trabajo">
              <i aria-hidden="true" className={`tela ${fabricClass(w.fabric)} picado-tb`} />
              <Cosido as="figcaption" className="etq">
                {w.title}
                <small>{w.detail}</small>
              </Cosido>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}
