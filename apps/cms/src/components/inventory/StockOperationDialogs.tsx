import { useState } from 'react';
import {
  adjustmentSchema,
  productionSchema,
  returnSchema,
  transferSchema,
  type Location,
  type StockRow,
} from '@fa/shared';
import { useMutation } from '../../hooks/useMutation';
import { inventoryApi, type InventoryWriteResponse } from '../../lib/inventoryApi';
import { firstError, parseWith, type ParseResult } from '../../lib/zodForm';
import { toastSuccess } from '../../store/toastStore';
import { Combobox } from '../ui/Combobox';
import { FormDialog } from '../ui/FormDialog';
import { TextAreaField } from '../ui/FormField';
import { NumberField } from '../ui/NumberField';
import { Select } from '../ui/Select';
import { FixedCountRows } from './FixedCountRows';
import { buildCountItems, groupCountRows } from './countRows';
import { VariantQtyRows, completeRows, newQtyRow, variantOptionLabel, type QtyRow } from './VariantQtyRows';

export type StockOperation = 'production' | 'transfer' | 'adjustment' | 'return';

interface CommonProps {
  stock: readonly StockRow[];
  locations: readonly Location[];
  onClose: () => void;
  onDone: () => void;
}

interface OperationConfig {
  title: string;
  submit: string;
  /** Mensaje de éxito a partir de lo que respondió la API. */
  success: (result: InventoryWriteResponse) => string;
}

const CONFIG: Record<StockOperation, OperationConfig> = {
  production: { title: 'Ingreso de producción', submit: 'Registrar ingreso', success: (r) => `Ingreso registrado (${r.count} ${r.count === 1 ? 'producto' : 'productos'})` },
  transfer: { title: 'Traslado entre puestos', submit: 'Trasladar', success: () => 'Traslado registrado' },
  adjustment: { title: 'Ajuste por conteo', submit: 'Aplicar conteo', success: (r) => (r.count === 0 ? 'El conteo coincide con el sistema: no hubo cambios' : `Ajuste aplicado a ${r.count} ${r.count === 1 ? 'variante' : 'variantes'}`) },
  return: { title: 'Devolución de cliente', submit: 'Registrar devolución', success: () => 'Devolución registrada: volvió al stock' },
};

/**
 * Un solo diálogo para las 4 escrituras de inventario (solo owner/admin). Los datos se validan con
 * los esquemas compartidos (`productionSchema`, `transferSchema`, `adjustmentSchema`, `returnSchema`).
 * Todo es inmediato: no hay "en tránsito".
 */
export function StockOperationDialog({
  operation,
  defaultLocationId,
  initialVariantIds,
  ...common
}: CommonProps & { operation: StockOperation; defaultLocationId: number | null; /** Variantes con las que arrancan las filas (p. ej. las tallas de un producto). */ initialVariantIds?: readonly number[] }) {
  const { stock, locations, onClose, onDone } = common;
  const config = CONFIG[operation];
  const activeLocations = locations.filter((l) => l.isActive);
  const locationOptions = activeLocations.map((l) => ({ value: String(l.id), label: l.name }));
  const fallback = defaultLocationId ?? activeLocations[0]?.id ?? null;

  const [locationId, setLocationId] = useState(fallback === null ? '' : String(fallback));
  const [toLocationId, setToLocationId] = useState(() => String(activeLocations.find((l) => l.id !== fallback)?.id ?? ''));
  const [rows, setRows] = useState<QtyRow[]>(() =>
    initialVariantIds?.length ? initialVariantIds.map((id) => ({ ...newQtyRow(), variantId: id })) : [newQtyRow()],
  );
  const fixedCount = operation === 'adjustment' && !!initialVariantIds?.length;
  const [counts, setCounts] = useState<Record<number, number | null>>({});
  const [variantId, setVariantId] = useState(() => (operation === 'return' && initialVariantIds?.length === 1 ? String(initialVariantIds[0]) : ''));
  const [quantity, setQuantity] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const { mutate, loading } = useMutation(async (data: unknown): Promise<InventoryWriteResponse> => {
    if (operation === 'production') return inventoryApi.production(data as Parameters<typeof inventoryApi.production>[0]);
    if (operation === 'transfer') return inventoryApi.transfer(data as Parameters<typeof inventoryApi.transfer>[0]);
    if (operation === 'adjustment') return inventoryApi.adjustment(data as Parameters<typeof inventoryApi.adjustment>[0]);
    return inventoryApi.returns(data as Parameters<typeof inventoryApi.returns>[0]);
  });

  const systemQty = (id: number): number => stock.find((s) => s.variantId === id)?.byLocation[Number(locationId)] ?? 0;

  function build(): ParseResult<unknown> {
    const location = Number(locationId);
    if (operation === 'production') return parseWith(productionSchema, { locationId: location, items: completeRows(rows), note });
    if (operation === 'transfer') {
      return parseWith(transferSchema, { fromLocationId: location, toLocationId: Number(toLocationId), items: completeRows(rows), note });
    }
    if (operation === 'adjustment') {
      if (fixedCount) return parseWith(adjustmentSchema, { locationId: location, items: buildCountItems(counts), note });
      const items = completeRows(rows).map(({ variantId: id, quantity: counted }) => ({ variantId: id, countedQty: counted }));
      return parseWith(adjustmentSchema, { locationId: location, items, note });
    }
    return parseWith(returnSchema, { locationId: location, variantId: Number(variantId), quantity: quantity ?? 0, note });
  }

  async function handleSubmit() {
    const parsed = build();
    if (!parsed.ok) {
      setError(firstError(parsed.errors) ?? 'Revisa los datos');
      return;
    }
    setError(null);
    const result = await mutate(parsed.data);
    if (result) {
      toastSuccess(config.success(result));
      onDone();
      onClose();
    }
  }

  const fixedGroups = fixedCount ? groupCountRows(stock, initialVariantIds ?? [], Number(locationId)) : [];
  const productName = stock.find((s) => s.variantId === initialVariantIds?.[0])?.productName;
  const title = fixedCount && productName ? `${config.title} · ${productName}` : config.title;
  const noteRequired = operation === 'adjustment' || operation === 'return';
  return (
    <FormDialog open title={title} submitLabel={config.submit} saving={loading} error={error} onSubmit={handleSubmit} onClose={onClose}>
      <Select label={operation === 'transfer' ? 'Sale de' : 'Puesto'} required value={locationId} onValueChange={setLocationId} options={locationOptions} />
      {operation === 'transfer' && <Select label="Llega a" required value={toLocationId} onValueChange={setToLocationId} options={locationOptions} />}

      {operation === 'return' ? (
        <>
          <Combobox
            label="Producto y talla"
            required
            value={variantId}
            onValueChange={setVariantId}
            options={stock
              .filter((s) => !initialVariantIds?.length || initialVariantIds.includes(s.variantId))
              .map((s) => ({ value: String(s.variantId), label: variantOptionLabel(s) }))}
            placeholder="Buscar producto…"
            searchPlaceholder="Producto, talla o color"
          />
          <NumberField label="Cantidad devuelta" inputMode="numeric" min={1} value={quantity} onValueChange={setQuantity} />
        </>
      ) : fixedCount ? (
        <FixedCountRows groups={fixedGroups} counts={counts} onCountChange={(id, value) => setCounts((prev) => ({ ...prev, [id]: value }))} />
      ) : (
        <VariantQtyRows
          rows={rows}
          onChange={setRows}
          stock={stock}
          quantityLabel={operation === 'adjustment' ? 'Contado' : 'Cantidad'}
          allowZero={operation === 'adjustment'}
          hint={operation === 'adjustment' || operation === 'transfer' ? (id) => `En sistema: ${systemQty(id)}` : undefined}
        />
      )}

      {operation === 'adjustment' && (
        <p className="rounded-md bg-info-bg p-3 text-sm text-info-fg">
          Escribe lo que contaste en físico; las tallas que dejes vacías no se tocan. El sistema calcula la diferencia y la registra como ajuste.
        </p>
      )}
      <TextAreaField
        label={noteRequired ? 'Motivo' : 'Nota (opcional)'}
        required={noteRequired}
        rows={2}
        maxLength={500}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder={operation === 'adjustment' ? 'Ej. Conteo de fin de mes' : operation === 'return' ? 'Ej. Talla equivocada' : ''}
      />
    </FormDialog>
  );
}
