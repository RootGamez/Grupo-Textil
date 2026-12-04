/** Divide una cifra de la landing ("+20", "100%") para poder animarla de 0 al valor final. */

export interface StatParts {
  prefix: string;
  target: number;
  suffix: string;
}

const STAT_PATTERN = /^(\D*)(\d+)(\D*)$/;

export function parseStat(raw: string): StatParts | null {
  const match = STAT_PATTERN.exec(raw.trim());
  if (!match) return null;
  const [, prefix = "", digits = "0", suffix = ""] = match;
  return { prefix, target: Number(digits), suffix };
}

export function formatStat(parts: StatParts, current: number): string {
  return `${parts.prefix}${Math.round(current)}${parts.suffix}`;
}
