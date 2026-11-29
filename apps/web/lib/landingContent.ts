import type { IconName } from "@/components/landing/Icon";

/** Textos de la landing (lo que dice el negocio sobre sí mismo). */

export interface ServiceItem {
  id: string;
  icon: IconName;
  title: string;
  blurb: string;
}

export const SERVICES: readonly ServiceItem[] = [
  {
    id: "uniformes",
    icon: "shirt",
    title: "Uniformes deportivos y escolares",
    blurb: "Confección de uniformes para colegios, equipos y empresas.",
  },
  {
    id: "a-medida",
    icon: "ruler",
    title: "Prendas a medida",
    blurb: "Confeccionadas según tus medidas y la idea que tienes en mente.",
  },
  {
    id: "bordados",
    icon: "needle",
    title: "Bordados personalizados",
    blurb: "Logos, nombres y escudos con acabado profesional.",
  },
  {
    id: "estampados",
    icon: "layers",
    title: "Estampados y sublimados",
    blurb: "Diseños a todo color aplicados sobre tus prendas.",
  },
  {
    id: "diseno",
    icon: "pen",
    title: "Diseño de estampados",
    blurb: "Diseñamos y creamos el estampado de tu proyecto.",
  },
  {
    id: "personalizacion",
    icon: "sparkles",
    title: "Personalización a tu gusto",
    blurb: "Personalizamos cada prenda según tus gustos e ideas.",
  },
];

export interface ProductItem {
  id: string;
  icon: IconName;
  title: string;
  /** Clase de textura de tela (globals.css) para la muestra. */
  fabric: string;
  light?: boolean;
}

export const PRODUCTS: readonly ProductItem[] = [
  { id: "escolares", icon: "cap", title: "Uniformes escolares", fabric: "tx-jersey-l", light: true },
  { id: "deportivos", icon: "shirt", title: "Conjuntos deportivos", fabric: "tx-taslan" },
  { id: "polos-shorts", icon: "shirt", title: "Polos y shorts", fabric: "tx-pique", light: true },
  { id: "medias", icon: "sock", title: "Medias y medias de fútbol", fabric: "tx-gingham", light: true },
  { id: "interior", icon: "layers", title: "Ropa interior", fabric: "tx-interlock", light: true },
  { id: "accesorios", icon: "shield", title: "Accesorios deportivos", fabric: "tx-jersey-w", light: true },
];

/** Detalle bajo la grilla de productos. */
export const PRODUCTS_NOTE = "Incluye canilleras y otros complementos deportivos.";

export interface StepItem {
  n: number;
  title: string;
  text: string;
}

export const STEPS: readonly StepItem[] = [
  {
    n: 1,
    title: "Consulta y cotización",
    text: "Escríbenos por WhatsApp y envíanos imágenes de referencia, fotos o diseños de lo que quieres estampar, bordar o confeccionar. Evaluamos tu solicitud y te enviamos la cotización.",
  },
  {
    n: 2,
    title: "Entrega del material",
    text: "Aprobada la cotización, nos haces llegar el material a trabajar: tela, polos, camisas, prendas u otro, según el servicio.",
  },
  {
    n: 3,
    title: "Pago del adelanto",
    text: "Para programar tu pedido se requiere un adelanto del 50% del monto total. Con este pago se confirma tu pedido.",
  },
  {
    n: 4,
    title: "Realización del trabajo",
    text: "Con el material recibido y el adelanto confirmado, hacemos el trabajo según las indicaciones, medidas y diseño que coordinamos.",
  },
  {
    n: 5,
    title: "Cancelación y entrega",
    text: "Al terminar te avisamos que tu pedido está listo. Para entregártelo se cancela el 50% restante del monto acordado.",
  },
];

export const STEPS_NOTE =
  "Para evitar confusiones y garantizar una buena organización, todos los pedidos siguen este proceso.";

export interface ValueItem {
  icon: IconName;
  title: string;
}

export const VALUES: readonly ValueItem[] = [
  { icon: "heart", title: "Cariño por cada detalle" },
  { icon: "check", title: "Compromiso con tu pedido" },
  { icon: "users", title: "Tradición familiar" },
];

export interface StatItem {
  value: string;
  label: string;
}

export const STATS: readonly StatItem[] = [
  { value: "+20", label: "años en el rubro textil" },
  { value: "3", label: "puestos en Pisco y San Clemente" },
  { value: "100%", label: "personalizado a tu medida" },
];
