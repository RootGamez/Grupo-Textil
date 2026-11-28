import { Cosido, type Thread } from "@/components/fabric/Cosido";
import { fabricClass } from "@/components/fabric/fabrics";
import { siteConfig } from "@/lib/siteConfig";

export function Services() {
  return (
    <section id="servicios" aria-labelledby="servicios-title" className="container-fa py-8">
      <h2 id="servicios-title" className="sec-title">
        Servicios <small>taller propio</small>
      </h2>
      <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 min-[480px]:grid-cols-2 lg:grid-cols-4">
        {siteConfig.services.map((s) => (
          <li key={s.id} className="min-w-0">
            <Cosido
              as="div"
              thread={s.thread as Thread}
              className={`parche relieve ${fabricClass(s.fabric)} ${s.light ? "claro" : ""} h-full`}
            >
              <h3>{s.title}</h3>
              <p>{s.blurb}</p>
              <ul>
                {s.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </Cosido>
          </li>
        ))}
      </ul>
    </section>
  );
}
