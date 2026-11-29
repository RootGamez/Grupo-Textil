/**
 * Punto único de configuración de marca. Web (landing, OG, JSON-LD), CMS
 * (nota de venta) y API (mensajes) leen de acá. Los datos marcados TODO son
 * placeholders hasta que el negocio confirme los reales.
 */
export const BRAND = {
  name: 'F&A Grupo Textil',
  fullName: 'F&A Grupo Textil',
  slogan: 'Calidad, creatividad y compromiso en cada detalle',
  description:
    'Fabricamos y confeccionamos ropa en Pisco, Ica. Bordados, sublimados, estampados y confección deportiva para personas, empresas, colegios y equipos.',

  /** URL pública del sitio. TODO(negocio): URL definitiva (*.pages.dev al inicio). */
  url: 'https://fa-grupo-textil.pages.dev',

  phone: '+51 907 855 615',
  phoneHref: 'tel:+51907855615',

  whatsapp: {
    /** Solo dígitos, con 51. El número vigente de las cotizaciones vive en `whatsapp_config`. */
    number: '51907855615',
    defaultMessage: '¡Hola! Quisiera hacer una consulta a F&A Grupo Textil.',
  },

  /** Datos de la nota de venta. TODO(negocio): razón social exacta (el RUC 10… es de persona natural). */
  legal: {
    ruc: '10222590359',
    businessName: 'F&A GRUPO TEXTIL (RAZÓN SOCIAL PENDIENTE)',
  },

  address: {
    /** TODO(negocio): dirección fiscal real. */
    street: 'Mercado de Pisco',
    locality: 'Pisco',
    region: 'Ica',
    country: 'PE',
    display: 'Pisco, Ica, Perú',
  },

  colors: {
    primary: '#1687cf',
    navy: '#073b70',
  },

  /** TODO(negocio): redes reales. */
  socials: [] as ReadonlyArray<{ name: string; url: string }>,
} as const;

export type Brand = typeof BRAND;
