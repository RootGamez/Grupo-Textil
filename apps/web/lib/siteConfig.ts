import type { NavLink, SocialLink } from "@/types";

/**
 * ÚNICA fuente de verdad de los datos del negocio.
 * Cambia aquí teléfono, dirección, redes y links — nada está
 * hardcodeado dentro de los componentes.
 */
export const siteConfig = {
  name: "F&A Grupo Textil",
  fullName: "F&A Grupo Textil",
  tagline: "Calidad, creatividad y compromiso en cada detalle",
  slogan: "Calidad, creatividad y compromiso en cada detalle",
  description:
    "F&A Grupo Textil en Pisco, Ica: ropa, bordado y sublimado personalizados. Calidad, creatividad y compromiso en cada detalle. Cotiza por WhatsApp.",

  /** URL pública del sitio (TODO: reemplazar por la URL *.workers.dev real o el dominio definitivo) */
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://fa-textil-web.workers.dev",

  // TODO: teléfono real del negocio
  phone: "+51 000 000 000",
  phoneHref: "tel:+51000000000",

  whatsapp: {
    // TODO: número real (formato internacional, sin "+")
    number: "51000000000", // TODO_WHATSAPP: reemplazar por el número real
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

  /** TODO_RUC: RUC real del negocio (no inventar). */
  ruc: "TODO_RUC",

  stalls: [
    { id: "pisco-ropa", place: "Mercado de Pisco", note: "Ropa lista para llevar", kind: "Ropa", fabric: "denim" },
    { id: "pisco-servicios", place: "Mercado de Pisco", note: "Bordado, sublimado, estampado", kind: "Servicios", fabric: "poly" },
    { id: "san-clemente", place: "San Clemente", note: "Ropa y pedidos", kind: "Mixto", fabric: "felt" },
  ],

  services: [
    { id: "bordado", title: "Bordado", fabric: "felt", thread: "", light: false, blurb: "Acabados para prendas, uniformes, gorras y accesorios.", items: ["Computarizado", "3D / alto relieve", "Plano y satinado", "Parches bordados", "Personalizado"] },
    { id: "sublimado", title: "Sublimado", fabric: "poly", thread: "", light: false, blurb: "Diseños a color para prendas y artículos compatibles.", items: ["Sublimado total", "Localizado", "Deportivo", "Diseños personalizados", "En poliéster"] },
    { id: "estampado", title: "Estampado", fabric: "canvas", thread: "hilo-navy", light: true, blurb: "Logotipos, nombres e ilustraciones aplicados a tu prenda.", items: ["Serigrafía", "DTF textil", "Vinil textil", "Plastisol", "Alto relieve", "Personalizado"] },
    { id: "confeccion", title: "Confección deportiva", fabric: "jersey-l", thread: "hilo-navy", light: true, blurb: "Prendas funcionales para equipos, empresas y grupos.", items: ["Polos deportivos", "Shorts y bermudas", "Pantalones y buzos", "Conjuntos y casacas", "Uniformes deportivos", "Confección a medida"] },
  ],

  /** Orden orientativo de ligero a pesado (legacy). */
  fabrics: [
    { name: "Jersey 30/1", note: "Ligero · polos y prendas frescas", fabric: "jersey-w" },
    { name: "Jersey 24/1", note: "Ligero a medio · polos", fabric: "jersey-l" },
    { name: "Jersey 20/1", note: "Medio · prendas casuales", fabric: "jersey-b" },
    { name: "Rib", note: "Elástico · cuellos y puños", fabric: "rib" },
    { name: "Interlock", note: "Doble tejido · prendas suaves", fabric: "interlock" },
    { name: "Piqué", note: "Textura · polos tipo camisa", fabric: "pique" },
    { name: "Franela", note: "Suave · prendas abrigadoras", fabric: "franela" },
    { name: "French terry", note: "Medio a grueso · buzos", fabric: "terry" },
    { name: "Felpa", note: "Gruesa · polerones", fabric: "felpa" },
    { name: "Drill", note: "Resistente · uniformes", fabric: "khaki" },
    { name: "Denim", note: "Pesado · prendas casuales", fabric: "denim" },
    { name: "Taslan y telas técnicas", note: "Deportivas y exteriores", fabric: "taslan" },
  ],

  navLinks: [
    { label: "Inicio", href: "/" },
    { label: "Catálogo", href: "/catalogo/" },
  ] satisfies NavLink[],

  /** Rutas de medios de marca (TODO: agregar los assets reales en public/) */
  media: {
    logo: "/icons/icon-512.png",
  },
} as const;
