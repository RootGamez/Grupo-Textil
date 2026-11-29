import { STEPS } from "@/lib/landingContent";

export function Steps() {
  return (
    <section aria-labelledby="pasos-title" className="tx-deep text-white">
      <div className="container-fa py-12 md:py-16">
        <h2 id="pasos-title" className="m-0 mb-6 font-head text-[34px] font-extrabold uppercase leading-none md:text-[48px]">
          Cómo trabajamos
        </h2>
        <ol className="m-0 grid list-none gap-3 p-0 md:grid-cols-3 md:gap-5">
          {STEPS.map((s) => (
            <li
              key={s.n}
              className="cosido flex gap-4 bg-white/10 p-4 md:flex-col md:p-5"
              style={{ ["--r" as string]: "12px", ["--thread" as string]: "rgba(255,255,255,.7)" }}
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-white font-head text-[26px] font-extrabold text-[var(--navy)]">
                {s.n}
              </span>
              <div>
                <h3 className="m-0 font-head text-[22px] font-extrabold uppercase leading-[1.05]">{s.title}</h3>
                <p className="mt-1.5 text-[15px] leading-snug text-[#e3f2fc]">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
