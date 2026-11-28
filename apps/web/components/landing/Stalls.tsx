import { Cosido } from "@/components/fabric/Cosido";
import { fabricClass } from "@/components/fabric/fabrics";
import { siteConfig } from "@/lib/siteConfig";

export function Stalls() {
  return (
    <section id="puestos" aria-labelledby="puestos-title" className="container-fa pb-8">
      <h2 id="puestos-title" className="sec-title">
        Puestos <small>visítanos</small>
      </h2>
      <ul className="m-0 grid list-none gap-2.5 p-0 md:grid-cols-3">
        {siteConfig.stalls.map((s, i) => (
          <li key={s.id}>
            <Cosido className="puesto">
              <span className="n" aria-hidden="true">
                {i + 1}
              </span>
              <span className="nombre">
                {s.place}
                <small>{s.note}</small>
              </span>
              <span className={`k ${fabricClass(s.fabric)}`}>{s.kind}</span>
            </Cosido>
          </li>
        ))}
      </ul>
    </section>
  );
}
