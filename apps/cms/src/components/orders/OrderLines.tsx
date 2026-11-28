import { formatPEN, type OrderItem } from '@fa/shared';

/** Líneas del pedido: lista vs precio real cuando hubo regateo. */
export function OrderLines({ items }: { items: OrderItem[] }) {
  return (
    <ul className="divide-y-2 divide-dashed divide-[#0a6aa8]/20">
      {items.map((item) => {
        const discounted = item.lineKind !== 'custom' && item.listUnitPriceCents !== item.unitPriceCents;
        const detail = [item.variantLabel, ...(item.options ?? []).map((option) => option.label), item.note].filter(Boolean).join(' · ');
        return (
          <li key={item.id} className="flex items-start justify-between gap-3 py-2.5">
            <div className="min-w-0">
              <p className="font-semibold">
                {item.quantity} × {item.description}
              </p>
              {detail && <p className="text-sm text-text-muted">{detail}</p>}
              <p className="text-sm text-text-muted">
                {discounted && <s className="mr-1.5">{formatPEN(item.listUnitPriceCents)}</s>}
                {formatPEN(item.unitPriceCents)} c/u
              </p>
            </div>
            <span className="font-display text-lg font-extrabold tabular-nums text-[#0a6aa8]">{formatPEN(item.lineTotalCents)}</span>
          </li>
        );
      })}
    </ul>
  );
}
