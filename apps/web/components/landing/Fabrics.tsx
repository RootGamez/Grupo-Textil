import { FabricSwatch } from "@/components/fabric/FabricSwatch";
import { siteConfig } from "@/lib/siteConfig";

export function Fabrics() {
  return (
    <section id="telas" aria-labelledby="telas-title" className="container-fa pb-10">
      <h2 id="telas-title" className="sec-title">
        Telas <small>{siteConfig.fabrics.length} tipos</small>
      </h2>
      <p className="ayuda mb-4 mt-0 max-w-[65ch]">
        Orden orientativo de ligero a pesado. El grosor real depende del gramaje y la composición de cada proveedor.
      </p>
      <ul className="telas">
        {siteConfig.fabrics.map((f) => (
          <li key={f.name} className="tela-item">
            <FabricSwatch fabric={f.fabric} />
            <b>{f.name}</b>
            <small>{f.note}</small>
          </li>
        ))}
      </ul>
      <div className="peso" aria-hidden="true">
        <span>Ligero</span>
        <span>Medio</span>
        <span>Pesado</span>
      </div>
    </section>
  );
}
