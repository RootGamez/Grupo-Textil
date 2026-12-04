"use client";

import { useEffect, useState } from "react";

interface NavLinkItem {
  label: string;
  href: string;
}

const BASE =
  "inline-flex min-h-11 items-center rounded px-3 font-head text-[16px] font-bold uppercase tracking-[.06em] no-underline transition-colors";

/** Enlaces del menú que marcan en qué bloque de la página estás. */
export function ActiveNavLinks({ links }: { links: readonly NavLinkItem[] }) {
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    const ids = links.flatMap((l) => l.href.split("#").slice(1, 2));
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActiveId(entry.target.id);
        }
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [links]);

  return (
    <>
      {links.map((link) => {
        const isActive = activeId !== null && link.href.endsWith(`#${activeId}`);
        return (
          <a
            key={link.href}
            href={link.href}
            aria-current={isActive ? "location" : undefined}
            className={`${BASE} ${
              isActive
                ? "bg-[#cfeafb] text-[var(--navy)] shadow-[inset_0_-2px_0_var(--blue-d)]"
                : "text-[var(--ink)] hover:bg-[#cfeafb]/60 hover:text-[var(--navy)]"
            }`}
          >
            {link.label}
          </a>
        );
      })}
    </>
  );
}
