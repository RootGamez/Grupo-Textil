import { useMemo } from 'react';
import type { Location } from '@fa/shared';
import { useSessionStore } from '../store/sessionStore';
import { useLocations, useStock } from './useCmsData';

/**
 * Alcance del inventario según el rol: el vendedor solo ve su puesto; owner/admin pueden filtrar
 * por puesto (`locationFilter` = id como texto, '' = todos).
 */
export function useStockScope(locationFilter: string) {
  const user = useSessionStore((s) => s.user);
  const isSeller = user?.role === 'seller';
  const ownLocationId = user?.location?.id;
  const { data: locations = [] } = useLocations();
  const stockState = useStock(isSeller ? ownLocationId : undefined);

  const activeLocations: Location[] = locations.filter((l) => l.isActive || (isSeller && l.id === ownLocationId));
  const selectedId = isSeller ? ownLocationId : locationFilter ? Number(locationFilter) : undefined;
  const visible = selectedId === undefined ? activeLocations : activeLocations.filter((l) => l.id === selectedId);
  const visibleIds = useMemo(() => visible.map((l) => l.id), [visible]);

  return { user, isSeller, locations, activeLocations, selectedId, visibleIds, ...stockState };
}
