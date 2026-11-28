import { env } from 'cloudflare:workers';
import { hashPassword } from '../../src/lib/password';
import { signToken } from '../../src/lib/jwt';
import { opsApp } from './app';

/**
 * Fixtures de la operación. `inventory_movements` es append-only y las ventas
 * referencian caja/puestos con RESTRICT, así que NO se limpia entre tests: cada
 * test arma su propio mundo (puesto + usuarios + catálogo) con ids únicos.
 */
const BASE = 'https://example.com/api';

export type StaffRole = 'owner' | 'admin' | 'seller';

export interface TestUser {
  id: number;
  token: string;
}

export interface TestLocation {
  id: number;
  series: string;
}

const uid = (): string => crypto.randomUUID().replaceAll('-', '');
const SERIES_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

function randomSeries(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(3));
  return `Z${[...bytes].map((b) => SERIES_CHARS[b % SERIES_CHARS.length]).join('')}`;
}

export async function createLocation(kind: 'retail' | 'services' | 'mixed' = 'mixed'): Promise<TestLocation> {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const series = randomSeries();
    try {
      const row = await env.DB.prepare(
        'INSERT INTO locations (slug, name, kind, receipt_series) VALUES (?, ?, ?, ?) RETURNING id',
      )
        .bind(`loc-${uid().slice(0, 12)}`, `Puesto ${series}`, kind, series)
        .first<{ id: number }>();
      return { id: row!.id, series };
    } catch {
      // serie repetida: se reintenta con otra
    }
  }
  throw new Error('no se pudo crear un puesto de prueba');
}

/** Usuario directo en D1 (sin pasar por la API) + token válido. Un seller requiere puesto. */
export async function createStaff(role: StaffRole, locationId: number | null = null): Promise<TestUser> {
  const email = `${role}-${uid()}@test.local`;
  const row = await env.DB.prepare(
    'INSERT INTO users (email, password_hash, name, role, location_id) VALUES (?, ?, ?, ?, ?) RETURNING id, token_version',
  )
    .bind(email, await hashPassword('correcthorsebattery'), `Test ${role}`, role, locationId)
    .first<{ id: number; token_version: number }>();
  const token = await signToken({ id: row!.id, email, role }, env.JWT_SECRET, row!.token_version);
  return { id: row!.id, token };
}

export async function api<T = unknown>(
  path: string,
  options: { token?: string; method?: string; body?: unknown } = {},
): Promise<{ status: number; body: T }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  const res = await opsApp.fetch(
    new Request(`${BASE}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    }),
    env,
  );
  return { status: res.status, body: (await res.json()) as T };
}

export interface TestProduct {
  productId: number;
  name: string;
  /** variantes en el orden pedido */
  variantIds: number[];
}

/** Producto con variantes `[talla, color]` y escalas `[minQty, precioCents]`. */
export async function createProduct(
  variants: ReadonlyArray<readonly [string, string]> = [['M', 'Blanco']],
  tiers: ReadonlyArray<readonly [number, number]> = [
    [1, 2500],
    [12, 2000],
  ],
): Promise<TestProduct> {
  const slug = `p${uid().slice(0, 14)}`;
  const category = await env.DB.prepare("INSERT INTO categories (kind, slug, name) VALUES ('product', ?, 'Ropa') RETURNING id")
    .bind(`c${uid().slice(0, 14)}`)
    .first<{ id: number }>();
  const name = `Polo ${slug}`;
  const product = await env.DB.prepare('INSERT INTO products (category_id, slug, name) VALUES (?, ?, ?) RETURNING id')
    .bind(category!.id, slug, name)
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
  return { productId: product!.id, name, variantIds };
}

export interface TestService {
  serviceId: number;
  name: string;
  /** opciones: id del recargo por unidad */
  optionIds: { tecnica: number; grande: number };
}

/** Servicio con escala 1→1000 / 50→800 y un grupo "Técnica" obligatorio (single) con una opción de recargo. */
export async function createService(): Promise<TestService> {
  const category = await env.DB.prepare("INSERT INTO categories (kind, slug, name) VALUES ('service', ?, 'Servicios') RETURNING id")
    .bind(`c${uid().slice(0, 14)}`)
    .first<{ id: number }>();
  const name = `Bordado ${uid().slice(0, 6)}`;
  const service = await env.DB.prepare('INSERT INTO services (category_id, slug, name) VALUES (?, ?, ?) RETURNING id')
    .bind(category!.id, `s${uid().slice(0, 14)}`, name)
    .first<{ id: number }>();
  for (const [minQty, cents] of [
    [1, 1000],
    [50, 800],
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
  const tecnica = await env.DB.prepare(
    "INSERT INTO service_options (group_id, label, surcharge_cents) VALUES (?, 'Punto cruz', 0) RETURNING id",
  )
    .bind(group!.id)
    .first<{ id: number }>();
  const grande = await env.DB.prepare(
    "INSERT INTO service_options (group_id, label, surcharge_cents) VALUES (?, 'Grande', 150) RETURNING id",
  )
    .bind(group!.id)
    .first<{ id: number }>();
  return { serviceId: service!.id, name, optionIds: { tecnica: tecnica!.id, grande: grande!.id } };
}

export async function stockOf(variantId: number, locationId: number): Promise<number> {
  const row = await env.DB.prepare('SELECT quantity FROM inventory_levels WHERE variant_id = ? AND location_id = ?')
    .bind(variantId, locationId)
    .first<{ quantity: number }>();
  return row?.quantity ?? 0;
}

export async function movementsOf(
  variantId: number,
  locationId: number,
): Promise<Array<{ type: string; qty_delta: number }>> {
  const { results } = await env.DB.prepare(
    'SELECT type, qty_delta FROM inventory_movements WHERE variant_id = ? AND location_id = ? ORDER BY id',
  )
    .bind(variantId, locationId)
    .all<{ type: string; qty_delta: number }>();
  return results;
}

/** Abre la caja del puesto como `token` (admin debe pasar `locationId`). */
export async function openCash(token: string, openingCashCents = 10_000, locationId?: number): Promise<number> {
  const res = await api<{ id: number }>('/cash-sessions', {
    token,
    method: 'POST',
    body: { openingCashCents, ...(locationId === undefined ? {} : { locationId }) },
  });
  if (res.status !== 201) throw new Error(`no se pudo abrir caja: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.id;
}

export interface World {
  loc: TestLocation;
  other: TestLocation;
  seller: TestUser;
  seller2: TestUser;
  sellerOther: TestUser;
  admin: TestUser;
  owner: TestUser;
}

/** Puesto propio + otro puesto, 2 sellers en el primero, 1 en el otro, admin y owner. */
export async function createWorld(): Promise<World> {
  const [loc, other] = await Promise.all([createLocation(), createLocation()]);
  const [seller, seller2, sellerOther, admin, owner] = await Promise.all([
    createStaff('seller', loc.id),
    createStaff('seller', loc.id),
    createStaff('seller', other.id),
    createStaff('admin'),
    createStaff('owner'),
  ]);
  return { loc, other, seller, seller2, sellerOther, admin, owner };
}
