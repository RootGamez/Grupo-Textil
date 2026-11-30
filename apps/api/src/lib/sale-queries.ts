import type { SaleDetail } from '@fa/shared';
import {
  mapSale,
  mapSaleItem,
  type SaleItemRow,
  type SaleRow,
} from '../db/opsRows';
import { auditNames } from '../db/audit';
import { badRequest } from './http-error';

/** Venta + nombre de quien la registró (para `mapSale`). */
export const SALE_SELECT = `SELECT s.*, ${auditNames('s')} FROM sales s`;

export const findSaleRow = (db: D1Database, id: number): Promise<SaleRow | null> =>
  db.prepare(`${SALE_SELECT} WHERE s.id = ?`).bind(id).first<SaleRow>();

export const findSaleRowByUuid = (db: D1Database, clientUuid: string): Promise<SaleRow | null> =>
  db.prepare(`${SALE_SELECT} WHERE s.client_uuid = ?`).bind(clientUuid).first<SaleRow>();

export interface CustomerSnapshot {
  customerId: number | null;
  customerName: string;
  customerDocument: string;
}

/**
 * Cliente de la venta: si hay `customerId` debe existir; el nombre/documento
 * escritos a mano mandan, y si faltan se copia el snapshot del cliente.
 */
export async function snapshotCustomer(
  db: D1Database,
  customerId: number | undefined,
  name: string,
  document: string,
): Promise<CustomerSnapshot> {
  if (customerId === undefined) return { customerId: null, customerName: name, customerDocument: document };
  const customer = await db
    .prepare('SELECT name, document_number FROM customers WHERE id = ?')
    .bind(customerId)
    .first<{ name: string; document_number: string }>();
  if (!customer) throw badRequest('El cliente no existe');
  return {
    customerId,
    customerName: name || customer.name,
    customerDocument: document || customer.document_number,
  };
}

interface SaleContextRow {
  location_name: string;
  receipt_series: string;
  seller_name: string | null;
}

/** `SaleDetail` para la nota de venta: líneas, puesto, vendedor, descuento y vuelto. */
export async function loadSaleDetail(db: D1Database, row: SaleRow): Promise<SaleDetail> {
  const [items, context] = await Promise.all([
    db.prepare('SELECT * FROM sale_items WHERE sale_id = ? ORDER BY id').bind(row.id).all<SaleItemRow>(),
    db
      .prepare(
        `SELECT l.name AS location_name, l.receipt_series AS receipt_series, u.name AS seller_name
           FROM locations l LEFT JOIN users u ON u.id = ?
          WHERE l.id = ?`,
      )
      .bind(row.created_by, row.location_id)
      .first<SaleContextRow>(),
  ]);
  const sale = mapSale(row);
  return {
    ...sale,
    items: items.results.map(mapSaleItem),
    location: {
      id: row.location_id,
      name: context?.location_name ?? '',
      receiptSeries: context?.receipt_series ?? row.receipt_series,
    },
    sellerName: context?.seller_name ?? null,
    discountCents: row.list_total_cents - row.total_cents,
    changeCents: row.cash_received_cents === null ? null : row.cash_received_cents - row.total_cents,
  };
}
