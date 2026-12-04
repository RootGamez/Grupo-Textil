"use client";

import { m } from "motion/react";
import { useEffect, useState } from "react";
import { WhatsAppIcon } from "@/components/fabric/icons";
import { WovenButton } from "@/components/fabric/WovenButton";
import { CatalogLink } from "@/components/landing/CatalogLink";
import { motionTokens, springs } from "@/lib/motion-tokens";
import { siteConfig } from "@/lib/siteConfig";

const HERO_ID = "inicio";

/**
 * Barra inferior solo para móvil con las dos acciones principales: catálogo (más peso)
 * y WhatsApp. Se esconde mientras el hero ya muestra ambos botones, así no estorba.
 */
export function MobileActionBar() {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const hero = document.getElementById(HERO_ID);
    if (!hero) {
      setIsVisible(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setIsVisible(!entry?.isIntersecting), {
      rootMargin: `-${motionTokens.distance.xl}px 0px 0px 0px`,
    });
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);

  return (
    <m.div
      inert={!isVisible}
      initial={{ y: "110%", opacity: 0 }}
      animate={isVisible ? { y: 0, opacity: 1 } : { y: "110%", opacity: 0 }}
      transition={springs.snappy}
      className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-dashed border-[#3aaee8]/45 bg-white/95 px-4 pb-[max(10px,env(safe-area-inset-bottom))] pt-2.5 shadow-[0_-4px_14px_rgba(15,23,32,.08)] backdrop-blur md:hidden"
    >
      <div className="mx-auto grid max-w-[520px] grid-cols-[1.3fr_1fr] gap-2">
        <CatalogLink block>Ver catálogo</CatalogLink>
        <WovenButton href={siteConfig.whatsapp.url} external variant="blanca" block>
          <WhatsAppIcon /> WhatsApp
        </WovenButton>
      </div>
    </m.div>
  );
}
