import type { PriceTier } from "./quoteEstimate";

// EJEMPLO: datos estáticos de muestra para la landing. Los precios reales se
// cargarán desde el panel/API cuando el dominio esté listo. No son tarifas oficiales.

export interface SampleProduct {
  id: string;
  name: string;
  detail: string;
  tiers: readonly PriceTier[];
}

export const SAMPLE_PRODUCTS: readonly SampleProduct[] = [
  {
    id: "polo",
    name: "Polo jersey 30/1",
    detail: "Tallas S a XXL · 8 colores",
    tiers: [
      { minQty: 1, unitPriceCents: 2500 },
      { minQty: 12, unitPriceCents: 2000 },
      { minQty: 50, unitPriceCents: 1700 },
    ],
  },
  {
    id: "poleron",
    name: "Polerón de felpa",
    detail: "Tallas S a XL · bordado incluido en el pedido",
    tiers: [
      { minQty: 1, unitPriceCents: 5500 },
      { minQty: 12, unitPriceCents: 4800 },
      { minQty: 50, unitPriceCents: 4200 },
    ],
  },
  {
    id: "camiseta",
    name: "Camiseta sublimada",
    detail: "Poliéster · sublimado total o localizado",
    tiers: [
      { minQty: 1, unitPriceCents: 3500 },
      { minQty: 12, unitPriceCents: 2800 },
      { minQty: 50, unitPriceCents: 2400 },
    ],
  },
];
