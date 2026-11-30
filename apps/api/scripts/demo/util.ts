/** Utilidades del seed de demostración: SQL, azar reproducible y fechas de Lima. */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MEDIA_MAX_UPLOAD_BYTES } from '@fa/shared';
import type { PhotoRef } from './catalog-data';

export interface Stmt {
  sql: string;
  params: unknown[];
}

export const stmt = (sql: string, ...params: unknown[]): Stmt => ({ sql, params });

/** INSERT de una fila a partir de un objeto columna → valor. */
export function insert(table: string, row: Record<string, unknown>): Stmt {
  const cols = Object.keys(row);
  return stmt(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`, ...Object.values(row));
}

/** Azar reproducible (mulberry32): el mismo seed genera siempre los mismos datos. */
export class Rng {
  private state: number;
  constructor(seed: number) {
    this.state = seed >>> 0;
  }
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }
  chance(p: number): boolean {
    return this.next() < p;
  }
  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)]!;
  }
  weighted<T>(items: ReadonlyArray<readonly [T, number]>): T {
    const total = items.reduce((s, [, w]) => s + w, 0);
    let r = this.next() * total;
    for (const [item, w] of items) {
      r -= w;
      if (r < 0) return item;
    }
    return items[items.length - 1]![0];
  }
  uuid(): string {
    const hex = Array.from({ length: 32 }, () => Math.floor(this.next() * 16).toString(16)).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20)}`;
  }
}

const LIMA_OFFSET_MS = 5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Día local de Lima ('YYYY-MM-DD') desplazado `offsetDays` desde hoy. */
export function limaDay(offsetDays: number, now = Date.now()): string {
  return new Date(now - LIMA_OFFSET_MS + offsetDays * DAY_MS).toISOString().slice(0, 10);
}

/** Minuto del día actual en Lima (0..1439). */
export function limaMinuteNow(now = Date.now()): number {
  const d = new Date(now - LIMA_OFFSET_MS);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

/** Hora local de Lima → timestamp UTC de la base ('YYYY-MM-DD HH:MM:SS'). */
export function limaToUtc(day: string, minuteOfDay: number): string {
  const ms = Date.parse(`${day}T00:00:00Z`) + minuteOfDay * 60_000 + LIMA_OFFSET_MS;
  return new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
}

export function isWeekend(day: string): boolean {
  const dow = new Date(`${day}T00:00:00Z`).getUTCDay();
  return dow === 0 || dow === 6;
}

export interface PhotoSize {
  w: number;
  h: number;
}

export function photoUrl(photo: PhotoRef, size: PhotoSize): string {
  const base = `https://images.unsplash.com/${photo.id}?w=${size.w}&h=${size.h}&fit=crop&q=80&fm=jpg`;
  return photo.zoom ? `${base}&crop=focalpoint&fp-x=0.5&fp-y=0.5&fp-z=${photo.zoom}` : base;
}

/**
 * Descarga una foto (con caché en disco) y valida que sea un JPEG razonable.
 * Los bytes se tratan como datos opacos: solo se guardan en R2, nunca se ejecutan.
 */
export async function fetchPhoto(cacheDir: string, photo: PhotoRef, size: PhotoSize): Promise<Uint8Array> {
  const url = photoUrl(photo, size);
  mkdirSync(cacheDir, { recursive: true });
  const file = join(cacheDir, `${createHash('sha1').update(url).digest('hex').slice(0, 16)}.jpg`);
  if (existsSync(file)) return new Uint8Array(readFileSync(file));

  const res = await fetch(url, { headers: { 'user-agent': 'fa-demo-seed/1.0' } });
  if (!res.ok) throw new Error(`No se pudo descargar ${photo.id}: HTTP ${res.status}`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
  if (!isJpeg || bytes.length > MEDIA_MAX_UPLOAD_BYTES) throw new Error(`Respuesta inesperada para ${photo.id}`);
  writeFileSync(file, bytes);
  return bytes;
}

/** Redondea hacia abajo a múltiplos de S/ 0.50 (así se regatea en el mercado). */
export const roundDown50 = (cents: number): number => Math.floor(cents / 50) * 50;
