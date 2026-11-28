import type { NavLink, SocialLink } from "@/types";

/**
 * ÚNICA fuente de verdad de los datos del negocio.
 * Cambia aquí teléfono, dirección, redes y links — nada está
 * hardcodeado dentro de los componentes.
 */
export const siteConfig = {
  name: "F&A Grupo Textil",
  fullName: "F&A Grupo Textil",
  slogan: "Calidad, creatividad y compromiso en cada detalle",
  description:
    "F&A Grupo Textil en Pisco, Ica: ropa, bordado y sublimado personalizados. Calidad, creatividad y compromiso en cada detalle. Cotiza por WhatsApp.",

  /** URL pública del sitio (TODO: reemplazar por la URL *.workers.dev real o el dominio definitivo) */
  url: "https://fa-textil-web.<subdominio>.workers.dev",

  // TODO: teléfono real del negocio
  phone: "+51 000 000 000",
  phoneHref: "tel:+51000000000",

  whatsapp: {
    // TODO: número real (formato internacional, sin "+")
    number: "51000000000",
    message: "¡Hola! Quisiera cotizar un pedido en F&A Grupo Textil.",
    get url(): string {
      return `https://wa.me/${this.number}?text=${encodeURIComponent(this.message)}`;
    },
  },

  address: {
    // TODO: dirección real
    street: "TODO: dirección",
    locality: "Pisco",
    region: "Ica",
    country: "PE",
    display: "Pisco, Ica, Perú",
  },

  /** Coordenadas del local (TODO: reemplazar por las reales; por ahora, Pisco centro) */
  geo: {
    latitude: -13.7099,
    longitude: -76.2057,
  },

  socials: [
    // TODO: redes reales
    { name: "WhatsApp", url: "https://wa.me/51000000000" },
  ] satisfies SocialLink[],

  navLinks: [
    { label: "Inicio", href: "/" },
    { label: "Catálogo", href: "/catalogo/" },
  ] satisfies NavLink[],

  /** Rutas de medios de marca (TODO: agregar los assets reales en public/) */
  media: {
    logo: "/icons/icon-512.png",
  },
} as const;
