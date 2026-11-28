/** Claves de tela (siteConfig) -> clase CSS de textura en globals.css. */
export type FabricKey =
  | "denim" | "drill" | "deep" | "felt" | "poly" | "canvas" | "jersey"
  | "jersey-w" | "jersey-l" | "jersey-b" | "rib" | "interlock" | "pique"
  | "franela" | "terry" | "felpa" | "khaki" | "taslan" | "gingham";

export function fabricClass(key: string): string {
  return `tx-${key}`;
}
