/**
 * Apariencia por estado de pedido, compartida por el tablero, la tarjeta y el
 * detalle. Cada estado se distingue por color, icono y texto (nunca solo color).
 * Colores de la paleta Tailwind a propósito: son semánticos (ámbar = por hacer,
 * azul = listo, verde = entregado, rojo = cancelado) y no existen como tokens.
 */
import { Ban, CheckCircle2, Clock, PackageCheck, Scissors, type LucideIcon } from 'lucide-react';
import { ORDER_STATUS_LABELS, type OrderStatus } from '@fa/shared';

export interface OrderStatusStyle {
  icon: LucideIcon;
  /** Etiqueta corta para pestañas y encabezados de columna. */
  shortLabel: string;
  /** Franja de color a la izquierda de la tarjeta. */
  stripe: string;
  /** Fondo + texto de la etiqueta cosida (StatusTag). */
  tag: string;
  /** Hilo punteado de la etiqueta (`--thread`). */
  thread: string;
  /** Encabezado de columna. */
  columnHead: string;
  /** Pestaña activa. */
  tabActive: string;
  /** Burbuja de conteo. */
  count: string;
}

export const ORDER_STATUS_STYLE: Record<OrderStatus, OrderStatusStyle> = {
  pending: {
    icon: Clock,
    shortLabel: 'Pendiente',
    stripe: 'bg-amber-500',
    tag: 'bg-amber-100 text-amber-900 ring-1 ring-amber-500/40',
    thread: '[--thread:rgba(120,53,15,0.5)]',
    columnHead: 'bg-amber-50 text-amber-900 border-amber-300',
    tabActive: 'border-amber-500 bg-amber-50 text-amber-900',
    count: 'bg-amber-500 text-amber-950',
  },
  in_production: {
    icon: Scissors,
    shortLabel: 'Producción',
    stripe: 'bg-violet-500',
    tag: 'bg-violet-100 text-violet-900 ring-1 ring-violet-500/40',
    thread: '[--thread:rgba(76,29,149,0.5)]',
    columnHead: 'bg-violet-50 text-violet-900 border-violet-300',
    tabActive: 'border-violet-500 bg-violet-50 text-violet-900',
    count: 'bg-violet-600 text-white',
  },
  ready: {
    icon: CheckCircle2,
    shortLabel: 'Listo',
    stripe: 'bg-blue-600',
    tag: 'bg-blue-600 text-white',
    thread: '[--thread:rgba(255,255,255,0.8)]',
    columnHead: 'bg-blue-50 text-blue-900 border-blue-300',
    tabActive: 'border-blue-600 bg-blue-50 text-blue-900',
    count: 'bg-blue-600 text-white',
  },
  delivered: {
    icon: PackageCheck,
    shortLabel: 'Entregado',
    stripe: 'bg-green-600',
    tag: 'bg-green-700 text-white',
    thread: '[--thread:rgba(255,255,255,0.8)]',
    columnHead: 'bg-green-50 text-green-900 border-green-300',
    tabActive: 'border-green-600 bg-green-50 text-green-900',
    count: 'bg-green-700 text-white',
  },
  cancelled: {
    icon: Ban,
    shortLabel: 'Cancelado',
    stripe: 'bg-red-400',
    tag: 'bg-red-50 text-red-800 line-through ring-1 ring-red-400/60',
    thread: '[--thread:rgba(153,27,27,0.4)]',
    columnHead: 'bg-red-50 text-red-900 border-red-300',
    tabActive: 'border-red-400 bg-red-50 text-red-900',
    count: 'bg-red-600 text-white',
  },
};

/** Orden de las columnas del tablero (flujo de izquierda a derecha). */
export const BOARD_STATUSES: readonly OrderStatus[] = ['pending', 'in_production', 'ready', 'delivered', 'cancelled'];

export const orderStatusLabel = (status: OrderStatus): string => ORDER_STATUS_LABELS[status];
