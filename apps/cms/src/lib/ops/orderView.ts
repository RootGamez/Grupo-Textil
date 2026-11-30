/**
 * Lógica de presentación de pedidos (pura): vencimientos, resumen de saldos,
 * qué transiciones puede hacer cada rol y su texto.
 */
import {
  ORDER_STATUS_LABELS,
  addLocalDays,
  isAdminRole,
  nextOrderStatuses,
  type OrderStatus,
  type OrderSummaryRow,
  type Role,
} from '@fa/shared';

export type DueState = 'none' | 'overdue' | 'today' | 'soon' | 'ok';

const SOON_DAYS = 2;
const MS_PER_DAY = 86_400_000;

const dayNumber = (day: string): number => Date.parse(`${day}T00:00:00Z`) / MS_PER_DAY;

/** Días desde `today` hasta `dueDate` (negativo = vencido). */
export function daysUntil(dueDate: string, today: string): number {
  return Math.round(dayNumber(dueDate) - dayNumber(today));
}

export function dueState(dueDate: string | null, today: string): DueState {
  if (!dueDate) return 'none';
  const days = daysUntil(dueDate, today);
  if (days < 0) return 'overdue';
  if (days === 0) return 'today';
  return days <= SOON_DAYS ? 'soon' : 'ok';
}

/** 'YYYY-MM-DD' → 'DD/MM/YYYY'. */
export function formatLocalDay(day: string): string {
  const [y, m, d] = day.split('-');
  return y && m && d ? `${d}/${m}/${y}` : day;
}

export function dueLabel(dueDate: string | null, today: string): string {
  if (!dueDate) return 'Sin fecha de entrega';
  const days = daysUntil(dueDate, today);
  if (days < -1) return `Vencido hace ${-days} días`;
  if (days === -1) return 'Venció ayer';
  if (days === 0) return 'Entrega hoy';
  if (days === 1) return 'Entrega mañana';
  return `Entrega ${formatLocalDay(dueDate)}`;
}

/** Estados en los que el pedido sigue abierto y puede tener saldo por cobrar. */
export const OPEN_STATUSES: readonly OrderStatus[] = ['pending', 'in_production', 'ready'];

export interface OrdersSummary {
  count: number;
  totalCents: number;
  paidCents: number;
  balanceCents: number;
  overdueCount: number;
}

export function summarizeOrders(rows: readonly OrderSummaryRow[], today: string): OrdersSummary {
  return rows.reduce<OrdersSummary>(
    (acc, row) => ({
      count: acc.count + 1,
      totalCents: acc.totalCents + row.totalCents,
      paidCents: acc.paidCents + row.paidCents,
      balanceCents: acc.balanceCents + Math.max(0, row.balanceCents),
      overdueCount: acc.overdueCount + (dueState(row.dueDate, today) === 'overdue' ? 1 : 0),
    }),
    { count: 0, totalCents: 0, paidCents: 0, balanceCents: 0, overdueCount: 0 },
  );
}

/** Vencidos primero, luego por fecha de entrega; sin fecha al final. No muta la entrada. */
export function sortByUrgency(rows: readonly OrderSummaryRow[]): OrderSummaryRow[] {
  return [...rows].sort((a, b) => {
    if (a.dueDate === b.dueDate) return a.id - b.id;
    if (a.dueDate === null) return 1;
    if (b.dueDate === null) return -1;
    return a.dueDate.localeCompare(b.dueDate);
  });
}

export interface StatusAction {
  to: OrderStatus;
  label: string;
  /** Motivo por el que no puede ejecutarse (se muestra deshabilitado); null = permitido. */
  blockedReason: string | null;
  /** Requiere motivo escrito (cancelar). */
  needsReason: boolean;
  /** Entregar con saldo: un admin debe confirmar viendo el saldo. */
  warnBalance: boolean;
}

const ACTION_LABELS: Record<OrderStatus, string> = {
  pending: 'Volver a pendiente',
  in_production: 'Pasar a producción',
  ready: 'Marcar listo',
  delivered: 'Entregar',
  cancelled: 'Cancelar pedido',
};

export const SELLER_BALANCE_BLOCK = 'Cobra el saldo antes de entregar';

/** Transiciones válidas desde `status`, con las restricciones del rol (vendedor no entrega con saldo). */
export function statusActions(status: OrderStatus, balanceCents: number, role: Role): StatusAction[] {
  const hasBalance = balanceCents > 0;
  return nextOrderStatuses(status).map((to) => ({
    to,
    label: ACTION_LABELS[to],
    needsReason: to === 'cancelled',
    warnBalance: to === 'delivered' && hasBalance && isAdminRole(role),
    blockedReason: to === 'delivered' && hasBalance && !isAdminRole(role) ? SELLER_BALANCE_BLOCK : null,
  }));
}

export const statusLabel = (status: OrderStatus): string => ORDER_STATUS_LABELS[status];

/** Filtros de la lista de pedidos (UI). */
export type OrderFilter = 'open' | OrderStatus | 'all';

export const ORDER_FILTER_OPTIONS: ReadonlyArray<{ value: OrderFilter; label: string }> = [
  { value: 'open', label: 'Pendientes' },
  { value: 'in_production', label: 'En producción' },
  { value: 'ready', label: 'Listos' },
  { value: 'delivered', label: 'Entregados' },
  { value: 'cancelled', label: 'Cancelados' },
  { value: 'all', label: 'Todos' },
];

/** Querystring de GET /orders según filtro, puesto y búsqueda del servidor. */
export function ordersQuery(filter: OrderFilter, locationId: number | null, search = ''): string {
  const params = new URLSearchParams();
  if (filter === 'open') params.set('open', '1');
  else if (filter !== 'all') params.set('status', filter);
  if (locationId !== null) params.set('locationId', String(locationId));
  if (search.trim()) params.set('q', search.trim().slice(0, 20));
  return params.toString();
}

/** Días pasados desde `today` para pintar "hace X días" en abonos; solo usa la fecha local. */
export const shiftDay = addLocalDays;

// ── Tablero ─────────────────────────────────────────────────────────────────

/** Paso "natural" siguiente de cada estado abierto: es el botón principal de la tarjeta. */
export const PRIMARY_NEXT: Partial<Record<OrderStatus, OrderStatus>> = {
  pending: 'in_production',
  in_production: 'ready',
  ready: 'delivered',
};

/** Separa la acción principal del resto (menú «Más»); la cancelación siempre queda en el resto. */
export function splitActions(
  actions: readonly StatusAction[],
  status: OrderStatus,
): { primary: StatusAction | null; rest: StatusAction[] } {
  const target = PRIMARY_NEXT[status];
  const primary = actions.find((action) => action.to === target) ?? null;
  return { primary, rest: actions.filter((action) => action !== primary) };
}

export type OrdersByStatus = Record<OrderStatus, OrderSummaryRow[]>;

/** Agrupa por estado; los abiertos van por urgencia (vencidos primero), los cerrados como llegan. */
export function groupByStatus(rows: readonly OrderSummaryRow[]): OrdersByStatus {
  const groups: OrdersByStatus = { pending: [], in_production: [], ready: [], delivered: [], cancelled: [] };
  for (const row of rows) groups[row.status].push(row);
  for (const status of OPEN_STATUSES) groups[status] = sortByUrgency(groups[status]);
  return groups;
}

export interface BoardSummary {
  openCount: number;
  overdueCount: number;
  /** Saldo por cobrar de pedidos abiertos. */
  balanceCents: number;
}

export function boardSummary(rows: readonly OrderSummaryRow[], today: string): BoardSummary {
  const { count, overdueCount, balanceCents } = summarizeOrders(
    rows.filter((row) => OPEN_STATUSES.includes(row.status)),
    today,
  );
  return { openCount: count, overdueCount, balanceCents };
}

/** Pestaña inicial: la primera columna accionable con pedidos (si no hay, Pendiente). */
export function defaultBoardStatus(groups: OrdersByStatus): OrderStatus {
  return OPEN_STATUSES.find((status) => groups[status].length > 0) ?? 'pending';
}

/** Copia la lista con el nuevo estado de un pedido (actualización local tras cambiar de estado). */
export function withStatus(rows: readonly OrderSummaryRow[], id: number, status: OrderStatus): OrderSummaryRow[] {
  return rows.map((row) => (row.id === id ? { ...row, status } : row));
}
