import { STATS } from "@/lib/landingContent";

export function Stats() {
  return (
    <section aria-label="F&A en cifras" className="container-fa pt-8">
      <ul className="m-0 grid list-none grid-cols-3 gap-2 p-0 md:gap-5">
        {STATS.map((s) => (
          <li
            key={s.label}
            className="cosido relieve border border-[var(--line)] bg-white px-2 py-4 text-center md:py-6"
            style={{ ["--r" as string]: "12px", ["--thread" as string]: "rgba(10,106,168,.55)" }}
          >
            <strong className="block font-head text-[34px] font-extrabold leading-none text-[var(--navy)] md:text-[52px]">{s.value}</strong>
            <span className="mt-1 block text-[13px] leading-tight text-[var(--ink)] md:text-[15px]">{s.label}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
