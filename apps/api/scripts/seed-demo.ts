/**
 * Siembra la base LOCAL con datos de demostración (catálogo con fotos reales de
 * Unsplash, usuarios, ventas, cajas, pedidos, gastos, cotizaciones y visitas)
 * para ver las vistas de la web y el CMS como se verían con uso real.
 *
 * Uso (con las migraciones locales aplicadas y SIN `wrangler dev` corriendo):
 *   pnpm --filter @fa/api db:seed:demo
 *
 * Escribe en el D1 y el R2 locales de Miniflare (.wrangler/state), nunca en la
 * cuenta de Cloudflare. Las fotos se cachean en .wrangler/demo-media.
 * Solo corre sobre una base sin productos; para repetir, borrar
 * .wrangler/state/v3/d1 y volver a aplicar las migraciones.
 */
import { join } from 'node:path';
import { getPlatformProxy } from 'wrangler';
import { buildCatalog, buildFabricPhotos, type MediaSink } from './demo/catalog';
import { simulateEvents, simulateQuotes } from './demo/activity';
import { emitSessions, initialStock, planSessions, simulateExpenses, simulateOrders, simulateSales,
  simulateTransfersAndAdjustments, type OpsContext } from './demo/ops';
import { DEMO_PASSWORD, buildCustomers, buildStaff, type LocationRow } from './demo/people';
import { Rng, type Stmt } from './demo/util';

const SEED = 20261130;
const ID_TABLES = ['categories', 'products', 'product_variants', 'services', 'service_option_groups', 'service_options',
  'users', 'customers', 'cash_sessions', 'sales', 'orders', 'quotes'];

interface Env {
  DB: D1Database;
  MEDIA: R2Bucket;
}

async function all<T>(db: D1Database, sql: string): Promise<T[]> {
  return (await db.prepare(sql).all<T>()).results;
}

async function idGenerator(db: D1Database): Promise<(table: string) => number> {
  const current = new Map<string, number>();
  for (const table of ID_TABLES) {
    const [row] = await all<{ m: number }>(db, `SELECT COALESCE(MAX(id), 0) AS m FROM ${table}`);
    current.set(table, row?.m ?? 0);
  }
  return (table) => {
    const next = (current.get(table) ?? 0) + 1;
    current.set(table, next);
    return next;
  };
}

/**
 * Por lotes: un único batch de miles de sentencias se aplica, pero el proxy
 * local corta la respuesta ("fetch failed"). Si un lote falla, los anteriores
 * ya quedaron escritos (ver el encabezado para resembrar desde cero).
 */
const BATCH_SIZE = 400;

async function run(db: D1Database, stmts: Stmt[]): Promise<void> {
  for (let i = 0; i < stmts.length; i += BATCH_SIZE) {
    const chunk = stmts.slice(i, i + BATCH_SIZE);
    await db.batch(chunk.map((s) => db.prepare(s.sql).bind(...s.params.map((p) => (p === undefined ? null : p)))));
    process.stdout.write(`\r  SQL ${Math.min(i + BATCH_SIZE, stmts.length)}/${stmts.length}`);
  }
  process.stdout.write('\n');
}

async function main(): Promise<void> {
  const proxy = await getPlatformProxy<Env>({ configPath: 'wrangler.toml', persist: true });
  try {
    const { DB: db, MEDIA: media } = proxy.env;
    const [{ n } = { n: 0 }] = await all<{ n: number }>(db, 'SELECT COUNT(*) AS n FROM products');
    if (n > 0) {
      throw new Error(`La base local ya tiene ${n} productos. Para resembrar: borrar .wrangler/state/v3/d1 y correr db:migrations:apply:local.`);
    }

    const rng = new Rng(SEED);
    const nextId = await idGenerator(db);
    const sink: MediaSink = {
      cacheDir: join('.wrangler', 'demo-media'),
      put: async (key, bytes) => {
        await media.put(key, bytes, { httpMetadata: { contentType: 'image/jpeg' } });
      },
    };

    console.log('Descargando fotos y armando catálogo');
    const catalogStmts: Stmt[] = [];
    const catalog = await buildCatalog(nextId, sink, catalogStmts);
    const fabrics = await all<{ id: number; name: string }>(db, 'SELECT id, name FROM fabrics');
    await buildFabricPhotos(fabrics, sink, catalogStmts);
    console.log(`\n  ${catalog.products.length} productos, ${catalog.services.length} servicios, ${fabrics.length} telas`);

    const locations = await all<LocationRow>(db, 'SELECT id, slug, kind, receipt_series, receipt_next_number FROM locations ORDER BY id');
    const methods = await all<{ key: string; is_cash: number }>(db, 'SELECT key, is_cash FROM payment_methods');
    const expenseCats = await all<{ id: number; name: string }>(db, 'SELECT id, name FROM expense_categories WHERE parent_id IS NULL');

    const peopleStmts: Stmt[] = [];
    const staff = await buildStaff(nextId, locations, peopleStmts);
    const customers = buildCustomers(nextId, peopleStmts);

    const ctx: OpsContext = {
      rng, nextId, catalog, locations, staff, customers,
      paymentMethods: new Map(methods.map((m) => [m.key, m.is_cash === 1])),
      expenseCategories: new Map(expenseCats.map((c) => [c.name, c.id])),
      sessionStmts: [], out: [], sessions: new Map(),
      receiptSeq: new Map(locations.map((l) => [l.id, l.receipt_next_number])),
    };
    console.log('Simulando operación');
    planSessions(ctx);
    initialStock(ctx);
    simulateSales(ctx);
    const plans = simulateQuotes(ctx, nextId, ctx.out);
    simulateOrders(ctx, plans);
    simulateExpenses(ctx);
    simulateTransfersAndAdjustments(ctx);
    simulateEvents(ctx, ctx.out);
    emitSessions(ctx);

    await run(db, [...catalogStmts, ...peopleStmts, ...ctx.sessionStmts, ...ctx.out]);

    const [totals] = await all<Record<string, number>>(db, `SELECT
      (SELECT COUNT(*) FROM product_media) AS fotos, (SELECT COUNT(*) FROM sales) AS ventas,
      (SELECT COUNT(*) FROM cash_sessions) AS cajas, (SELECT COUNT(*) FROM orders) AS pedidos,
      (SELECT COUNT(*) FROM expenses) AS gastos, (SELECT COUNT(*) FROM quotes) AS cotizaciones,
      (SELECT COUNT(*) FROM events) AS eventos, (SELECT COUNT(*) FROM inventory_movements) AS movimientos`);
    console.log('Listo:', totals);
    console.log(`\nUsuarios (contraseña para todos: ${DEMO_PASSWORD})`);
    for (const u of staff.logins) console.log(`  ${u.role.padEnd(6)} ${u.email}  — ${u.name}`);
  } finally {
    await proxy.dispose();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
