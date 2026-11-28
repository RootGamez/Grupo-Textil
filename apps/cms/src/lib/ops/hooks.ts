/**
 * Hooks compartidos de las pantallas de operación: puesto activo, caja
 * abierta, métodos de pago y día local.
 */
import { useCallback, useMemo, useState } from 'react';
import { isAdminRole, todayLocal, type Location, type PaymentMethod, type Role } from '@fa/shared';
import { useAsync } from '../../hooks/useAsync';
import { useSessionStore } from '../../store/sessionStore';
import { clearPosCart } from './cartStore';
import { fetchCurrentSession, fetchLocations, fetchMe, fetchPaymentMethods } from '../opsApi';

const STALL_KEY = 'fa-cms-stall';

function readStall(): number | null {
  try {
    const raw = window.sessionStorage.getItem(STALL_KEY);
    return raw ? Number(raw) : null;
  } catch {
    return null;
  }
}

function writeStall(id: number): void {
  try {
    window.sessionStorage.setItem(STALL_KEY, String(id));
  } catch {
    /* sin persistencia: se ignora a propósito */
  }
}

export type StallInfo = Pick<Location, 'id' | 'slug' | 'name' | 'kind'>;

export interface ActiveLocation {
  role: Role | null;
  isAdmin: boolean;
  /** Puesto sobre el que se opera: el del vendedor, o el elegido por el admin. */
  locationId: number | null;
  location: StallInfo | null;
  locations: Location[];
  setLocationId: (id: number) => void;
  loading: boolean;
  error: string | null;
  retry: () => void;
}

export function useActiveLocation(): ActiveLocation {
  const user = useSessionStore((state) => state.user);
  const role = user?.role ?? null;
  const isAdmin = role !== null && isAdminRole(role);
  const me = useAsync(fetchMe, [user?.id]);
  const locs = useAsync(fetchLocations, []);
  const [picked, setPicked] = useState<number | null>(readStall);

  const locations = useMemo(() => (locs.data ?? []).filter((location) => location.isActive), [locs.data]);
  const adminChoice = locations.find((location) => location.id === picked) ?? locations[0] ?? null;
  const location: StallInfo | null = isAdmin ? adminChoice : (me.data?.location ?? null);

  const setLocationId = useCallback((id: number) => {
    // El ticket pertenece a un puesto (catálogo y stock): al cambiar de puesto se vacía.
    if (id !== readStall()) clearPosCart();
    writeStall(id);
    setPicked(id);
  }, []);

  const retry = () => {
    me.refetch();
    locs.refetch();
  };

  return {
    role,
    isAdmin,
    locationId: location?.id ?? null,
    location,
    locations,
    setLocationId,
    loading: me.loading || locs.loading,
    error: isAdmin ? locs.error : (me.error ?? null),
    retry,
  };
}

/** Caja abierta del puesto (null = no hay). `data === undefined` mientras carga. */
export function useCurrentSession(locationId: number | null) {
  return useAsync(
    () => (locationId === null ? Promise.resolve(null) : fetchCurrentSession(locationId)),
    [locationId],
  );
}

export function usePaymentMethods(): { methods: PaymentMethod[]; loading: boolean } {
  const state = useAsync(fetchPaymentMethods, []);
  const methods = useMemo(() => (state.data ?? []).filter((method) => method.isActive), [state.data]);
  return { methods, loading: state.loading };
}

/** Día local de Lima ("hoy"), fijo durante la vida de la pantalla. */
export function useToday(): string {
  const [today] = useState(() => todayLocal());
  return today;
}
