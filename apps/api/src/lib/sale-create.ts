import type { LinesSummary } from '@fa/shared';
import type { PricedLineData } from './sale-pricing';
import { insertLineStatement, isStockLine, saleMovementStatement } from './sale-statements';
import { classifyUniqueClash, MAX_NUMBERING_ATTEMPTS } from './sale-unique';

export interface NewSale {
  clientUuid: string;
  sessionId: number;
  userId: number;
  paymentMethod: string;
  cashReceivedCents: number | null;
  customerId: number | null;
  customerName: string;
  customerDocument: string;
  note: string;
  lines: readonly PricedLineData[];
  totals: LinesSummary;
}

export type SaleInsertResult = 'created' | 'existing' | 'session_closed';

/**
 * Venta + líneas + movimientos de stock en UN solo `DB.batch` (transacción).
 * La cabecera es `INSERT … SELECT` desde la caja abierta: toma el puesto, la
 * serie y el correlativo en el mismo statement (el trigger avanza el
 * correlativo). Si la caja se cerró, `changes = 0` y nada más se inserta.
 */
function buildSaleBatch(db: D1Database, sale: NewSale): D1PreparedStatement[] {
  const header = db
    .prepare(
      `INSERT INTO sales (location_id, session_id, receipt_series, receipt_seq, receipt_number, created_by,
                          customer_id, customer_name, customer_document, list_total_cents, total_cents,
                          payment_method, cash_received_cents, note, client_uuid)
       SELECT cs.location_id, cs.id, l.receipt_series, l.receipt_next_number,
              l.receipt_series || '-' || printf('%08d', l.receipt_next_number),
              ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
         FROM cash_sessions cs JOIN locations l ON l.id = cs.location_id
        WHERE cs.id = ? AND cs.closed_at IS NULL`,
    )
    .bind(
      sale.userId,
      sale.customerId,
      sale.customerName,
      sale.customerDocument,
      sale.totals.listTotalCents,
      sale.totals.totalCents,
      sale.paymentMethod,
      sale.cashReceivedCents,
      sale.note,
      sale.clientUuid,
      sale.sessionId,
    );
  const byUuid = 'p.client_uuid = ?';
  const items = sale.lines.map((line) => insertLineStatement(db, 'sale', line, byUuid, [sale.clientUuid]));
  const movements = sale.lines
    .filter(isStockLine)
    .map((line) => saleMovementStatement(db, line, sale.userId, sale.clientUuid));
  return [header, ...items, ...movements];
}

/**
 * Inserta la venta. Choque en `client_uuid` ⇒ ya existía (idempotencia);
 * choque de correlativo ⇒ se reintenta hasta `MAX_NUMBERING_ATTEMPTS` veces.
 */
export async function insertSale(db: D1Database, sale: NewSale): Promise<SaleInsertResult> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const [header] = await db.batch(buildSaleBatch(db, sale));
      return header!.meta.changes === 0 ? 'session_closed' : 'created';
    } catch (err) {
      const clash = classifyUniqueClash(err);
      if (clash === 'client_uuid') return 'existing';
      if (clash !== 'receipt' || attempt >= MAX_NUMBERING_ATTEMPTS) throw err;
    }
  }
}
