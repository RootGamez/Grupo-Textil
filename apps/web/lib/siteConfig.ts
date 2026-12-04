import type { NavLink, SocialLink } from "@/types";

/**
 * ÚNICA fuente de verdad de los datos del negocio.
 * Cambia aquí teléfono, dirección, redes y links — nada está
 * hardcodeado dentro de los componentes.
 */
export const siteConfig = {
  name: "F&A Grupo Textil",
  fullName: "F&A Grupo Textil",
  tagline: "Diseñamos, confeccionamos y vestimos tus ideas",
  slogan: "Tú imaginas, nosotros lo hacemos realidad",
  description:
    "Empresa familiar con más de 20 años en el rubro textil, en Pisco, Ica. Confección de uniformes deportivos y escolares, prendas a medida, bordados, estampados y sublimados. Cotiza por WhatsApp.",

  /** URL pública del sitio (TODO: reemplazar por la URL *.workers.dev real o el dominio definitivo) */
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://fa-textil-web.workers.dev",

  phone: "+51 907 855 615",
  phoneHref: "tel:+51907855615",

  whatsapp: {
    /** Formato internacional, sin "+". */
    number: "51907855615",
    message: "¡Hola! Quisiera cotizar un pedido en F&A Grupo Textil.",
    get url(): string {
      return `https://wa.me/${this.number}?text=${encodeURIComponent(this.message)}`;
    },
  },

  address: {
    // TODO: dirección exacta de los puestos (calle / número de puesto)
    street: "Pisco",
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
    { name: "WhatsApp", url: "https://wa.me/51907855615" },
  ] satisfies SocialLink[],

  ruc: "10222590359",

  stalls: [
    { id: "pisco-ropa", place: "Mercado de Pisco", note: "Ropa lista para llevar", kind: "Ropa", fabric: "denim" },
    { id: "pisco-servicios", place: "Mercado de Pisco", note: "Bordado, sublimado, estampado", kind: "Servicios", fabric: "poly" },
    { id: "san-clemente", place: "San Clemente", note: "Ropa y pedidos", kind: "Mixto", fabric: "felt" },
  ],

  navLinks: [
    { label: "Servicios", href: "/#servicios" },
    { label: "Bordado", href: "/#bordado" },
    { label: "Productos", href: "/#productos" },
    { label: "Nosotros", href: "/#nosotros" },
    { label: "Contacto", href: "/#contacto" },
  ] satisfies NavLink[],

  /** Rutas de medios de marca (public/brand, public/img). */
  media: {
    logo: "/brand/logo-720.png",
    logoWebp: "/brand/logo-720.webp",
    logoSmallWebp: "/brand/logo-256.webp",
  },
} as const;
