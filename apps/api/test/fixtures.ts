import { env } from 'cloudflare:workers';
import { hashPassword } from '../src/lib/password';
import { signToken } from '../src/lib/jwt';
import { coreApp } from './core-app';

/**
 * Fixtures de las rutas de personas, catálogo, web, POS e inventario. El storage
 * se aísla por archivo de test (con las migraciones 0001-0003 ya aplicadas: puestos,
 * métodos de pago, telas, WhatsApp), pero se comparte entre los `it` del archivo:
 * cada test usa ids/slugs únicos en vez de limpiar tablas append-only.
 */
const BASE = 'https://example.com/api';

export type StaffRole = 'owner' | 'admin' | 'seller';

export interface TestUser {
  id: number;
  email: string;
  token: string;
}

export const uid = (): string => crypto.randomUUID().replaceAll('-', '');

/** Id de uno de los 3 puestos de 0003 (pisco-comercial, pisco-servicios, san-clemente). */
export async function locationId(slug: string): Promise<number> {
  const row = await env.DB.prepare('SELECT id FROM locations WHERE slug = ?').bind(slug).first<{ id: number }>();
  if (!row) throw new Error(`puesto de referencia inexistente: ${slug}`);
  return row.id;
}

/** Usuario directo en D1 (sin pasar por la API) + token válido. Un seller requiere puesto. */
export async function createStaff(role: StaffRole, location: number | null = null): Promise<TestUser> {
  const email = `${role}-${uid()}@test.local`;
  const row = await env.DB.prepare(
    'INSERT INTO users (email, password_hash, name, role, location_id) VALUES (?, ?, ?, ?, ?) RETURNING id, token_version',
  )
    .bind(email, await hashPassword('correcthorsebattery'), `Test ${role}`, role, location)
    .first<{ id: number; token_version: number }>();
  const token = await signToken({ id: row!.id, email, role }, env.JWT_SECRET, row!.token_version);
  return { id: row!.id, email, token };
}

/** R2 en memoria: el config de test no declara el bucket MEDIA. */
export class FakeBucket {
  readonly objects = new Map<string, { body: ArrayBuffer; contentType: string }>();

  async put(key: string, body: ArrayBuffer, options?: { httpMetadata?: { contentType?: string } }): Promise<void> {
    this.objects.set(key, { body, contentType: options?.httpMetadata?.contentType ?? '' });
  }

  async get(key: string): Promise<{ body: ArrayBuffer; httpEtag: string; writeHttpMetadata: (h: Headers) => void } | null> {
    const object = this.objects.get(key);
    if (!object) return null;
    return {
      body: object.body,
      httpEtag: '"etag"',
      writeHttpMetadata: (headers) => headers.set('content-type', object.contentType),
    };
  }

  async delete(key: string): Promise<void> {
    this.objects.delete(key);
  }
}

export interface ApiOptions {
  token?: string;
  method?: string;
  body?: unknown;
  /** Reemplaza el binding MEDIA (R2) con uno en memoria. */
  media?: FakeBucket;
  headers?: Record<string, string>;
}

const ctx = { waitUntil: () => undefined, passThroughOnException: () => undefined } as unknown as ExecutionContext;

/** Llama a la API como `token` (o anónimo) y devuelve status + body JSON (o null si no hay cuerpo). */
export async function api<T = unknown>(path: string, options: ApiOptions = {}): Promise<{ status: number; body: T }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...options.headers };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  const res = await coreApp.fetch(
    new Request(`${BASE}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    }),
    options.media ? { ...env, MEDIA: options.media } : env,
    ctx,
  );
  const isJson = (res.headers.get('content-type') ?? '').includes('json');
  const text = isJson ? await res.text() : '';
  if (!isJson) await res.arrayBuffer();
  return { status: res.status, body: (text ? JSON.parse(text) : null) as T };
}

/** Sube un archivo (multipart) a un endpoint de media. */
export async function upload(
  path: string,
  token: string,
  media: FakeBucket,
  file: { name: string; type: string; bytes?: number },
): Promise<{ status: number; body: unknown }> {
  const form = new FormData();
  form.set('file', new File([new Uint8Array(file.bytes ?? 8)], file.name, { type: file.type }));
  const res = await coreApp.fetch(
    new Request(`${BASE}${path}`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form }),
    { ...env, MEDIA: media },
    ctx,
  );
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

export interface SeededProduct {
  id: number;
  slug: string;
  variantIds: number[];
}

/** Producto activo con variantes `[talla, color]` y escalas `[minQty, cents]` (categoría propia del archivo). */
export async function seedProduct(
  variants: ReadonlyArray<readonly [string, string]> = [['M', 'Blanco']],
  tiers: ReadonlyArray<readonly [number, number]> = [
    [1, 2500],
    [12, 2000],
  ],
  options: { showPriceOnWeb?: boolean } = {},
): Promise<SeededProduct> {
  const slug = `p${uid().slice(0, 14)}`;
  const category = await env.DB.prepare("INSERT INTO categories (kind, slug, name) VALUES ('product', ?, 'Ropa') RETURNING id")
    .bind(`c${uid().slice(0, 14)}`)
    .first<{ id: number }>();
  const product = await env.DB.prepare(
    'INSERT INTO products (category_id, slug, name, show_price_on_web) VALUES (?, ?, ?, ?) RETURNING id',
  )
    .bind(category!.id, slug, `Polo ${slug}`, options.showPriceOnWeb === false ? 0 : 1)
    .first<{ id: number }>();
  const variantIds: number[] = [];
  for (const [size, color] of variants) {
    const v = await env.DB.prepare('INSERT INTO product_variants (product_id, size, color) VALUES (?, ?, ?) RETURNING id')
      .bind(product!.id, size, color)
      .first<{ id: number }>();
    variantIds.push(v!.id);
  }
  for (const [minQty, cents] of tiers) {
    await env.DB.prepare('INSERT INTO price_tiers (product_id, min_qty, unit_price_cents) VALUES (?, ?, ?)')
      .bind(product!.id, minQty, cents)
      .run();
  }
  return { id: product!.id, slug, variantIds };
}

export interface SeededService {
  id: number;
  slug: string;
  /** Grupo "Técnica" (single, obligatorio) con una opción sin recargo y otra de S/ 3.00. */
  options: { basic: number; premium: number };
}

/** Servicio con escalas 1→1000 / 12→800 y un grupo obligatorio con dos opciones. */
export async function seedService(options: { showPriceOnWeb?: boolean } = {}): Promise<SeededService> {
  const slug = `s${uid().slice(0, 14)}`;
  const category = await env.DB.prepare("INSERT INTO categories (kind, slug, name) VALUES ('service', ?, 'Servicios') RETURNING id")
    .bind(`c${uid().slice(0, 14)}`)
    .first<{ id: number }>();
  const service = await env.DB.prepare(
    'INSERT INTO services (category_id, slug, name, show_price_on_web) VALUES (?, ?, ?, ?) RETURNING id',
  )
    .bind(category!.id, slug, `Bordado ${slug}`, options.showPriceOnWeb === false ? 0 : 1)
    .first<{ id: number }>();
  for (const [minQty, cents] of [
    [1, 1000],
    [12, 800],
  ] as const) {
    await env.DB.prepare('INSERT INTO service_price_tiers (service_id, min_qty, unit_price_cents) VALUES (?, ?, ?)')
      .bind(service!.id, minQty, cents)
      .run();
  }
  const group = await env.DB.prepare(
    "INSERT INTO service_option_groups (service_id, name, selection, is_required) VALUES (?, 'Técnica', 'single', 1) RETURNING id",
  )
    .bind(service!.id)
    .first<{ id: number }>();
  const optionIds: number[] = [];
  for (const [label, surcharge] of [['Plano', 0], ['3D', 300]] as const) {
    const row = await env.DB.prepare(
      'INSERT INTO service_options (group_id, label, surcharge_cents) VALUES (?, ?, ?) RETURNING id',
    )
      .bind(group!.id, label, surcharge)
      .first<{ id: number }>();
    optionIds.push(row!.id);
  }
  return { id: service!.id, slug, options: { basic: optionIds[0]!, premium: optionIds[1]! } };
}

/** Stock inicial por la vía legítima: un movimiento (el trigger actualiza inventory_levels). */
export async function addStock(variantId: number, location: number, quantity: number): Promise<void> {
  await env.DB.prepare(
    "INSERT INTO inventory_movements (variant_id, location_id, qty_delta, type, note) VALUES (?, ?, ?, ?, 'test')",
  )
    .bind(variantId, location, quantity, quantity > 0 ? 'production' : 'adjustment')
    .run();
}

/** `fetch` crudo contra la app (para tests que arman Request/Headers a mano). */
export const app = {
  fetch: (url: string, init: RequestInit = {}): Promise<Response> =>
    Promise.resolve(coreApp.fetch(new Request(url, init), env, ctx)),
};
