/**
 * Ticket en curso del POS. Se guarda en sessionStorage para que un refresco
 * accidental en el puesto no pierda la venta. Cada edición renueva los
 * `clientUuid` (idempotencia: un reintento sin cambios reutiliza el mismo).
 */
import { create } from 'zustand';
import { onLogout } from '../../store/sessionStore';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import {
  addLine,
  removeLine,
  setNote,
  setQuantity,
  setRealPrice,
  type CartLine,
  type NewCartLine,
} from '../posCart';
import type { CustomerRef } from '../posCartInput';

/** Misma clave que limpia `sessionStore` al cerrar sesión. */
export const POS_CART_STORAGE_KEY = 'fa-pos-cart';

interface Uuids {
  saleUuid: string;
  orderUuid: string;
  paymentUuid: string;
}

export interface PosCartState extends Uuids {
  lines: CartLine[];
  customer: CustomerRef | null;
  add: (line: NewCartLine) => void;
  setQty: (key: string, quantity: number) => void;
  setPrice: (key: string, realUnitCents: number | null) => void;
  setLineNote: (key: string, note: string) => void;
  remove: (key: string) => void;
  setCustomer: (customer: CustomerRef | null) => void;
  clear: () => void;
}

const freshUuids = (): Uuids => ({
  saleUuid: crypto.randomUUID(),
  orderUuid: crypto.randomUUID(),
  paymentUuid: crypto.randomUUID(),
});

/** sessionStorage puede no existir o lanzar (modo privado): el ticket sigue en memoria. */
const safeSessionStorage: StateStorage = {
  getItem: (name) => {
    try {
      return window.sessionStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      window.sessionStorage.setItem(name, value);
    } catch {
      /* sin persistencia: se ignora a propósito */
    }
  },
  removeItem: (name) => {
    try {
      window.sessionStorage.removeItem(name);
    } catch {
      /* sin persistencia: se ignora a propósito */
    }
  },
};

export const usePosCartStore = create<PosCartState>()(
  persist(
    (set) => ({
      lines: [],
      customer: null,
      ...freshUuids(),
      add: (line) => set((s) => ({ lines: addLine(s.lines, line), ...freshUuids() })),
      setQty: (key, quantity) => set((s) => ({ lines: setQuantity(s.lines, key, quantity), ...freshUuids() })),
      setPrice: (key, cents) => set((s) => ({ lines: setRealPrice(s.lines, key, cents), ...freshUuids() })),
      setLineNote: (key, note) => set((s) => ({ lines: setNote(s.lines, key, note), ...freshUuids() })),
      remove: (key) => set((s) => ({ lines: removeLine(s.lines, key), ...freshUuids() })),
      setCustomer: (customer) => set({ customer, ...freshUuids() }),
      clear: () => set({ lines: [], customer: null, ...freshUuids() }),
    }),
    { name: POS_CART_STORAGE_KEY, storage: createJSONStorage(() => safeSessionStorage) },
  ),
);

/** Vacía el ticket (al cerrar sesión o terminar una venta). */
export const clearPosCart = (): void => usePosCartStore.getState().clear();

// El ticket es de quien lo armó: no debe heredarlo la próxima persona en el mismo equipo.
onLogout(clearPosCart);
