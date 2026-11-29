import { useMemo, useState } from 'react';
import { ShoppingBag } from 'lucide-react';
import { formatPEN, isAdminRole, type PaymentMethod, type SaleDetail } from '@fa/shared';
import { useBusinessSettings } from '../../hooks/useCmsData';
import { useSessionStore } from '../../store/sessionStore';
import { usePosCartStore } from '../../lib/ops/cartStore';
import type { StallInfo } from '../../lib/ops/hooks';
import type { PosCatalog, PosProduct, PosService } from '../../lib/ops/types';
import { cartUnits } from '../../lib/posCart';
import { buildIndex } from '../../lib/posCatalog';
import { cartBlockers, cartTotals, priceCart } from '../../lib/posCartPricing';
import { Button } from '../ui/Button';
import { Sheet, SheetContent, SheetTitle } from '../ui/sheet';
import { ReceiptDialog } from '../receipt/ReceiptDialog';
import { CartPanel } from './CartPanel';
import { CatalogPanel } from './CatalogPanel';
import { CustomLineDialog } from './CustomLineDialog';
import { OrderFromCartDialog } from './OrderFromCartDialog';
import { PaymentDialog } from './PaymentDialog';
import { ProductPicker } from './ProductPicker';
import { ServicePicker } from './ServicePicker';

interface PosWorkspaceProps {
  catalog: PosCatalog;
  location: StallInfo;
  methods: PaymentMethod[];
  /** Solo se manda cuando opera un admin/owner. */
  adminLocationId?: number;
  onSold: () => void;
}

type ActiveDialog = 'payment' | 'order' | null;

/** Catálogo + ticket. En celular el ticket es una hoja lateral con barra fija de total. */
export function PosWorkspace({ catalog, location, methods, adminLocationId, onSold }: PosWorkspaceProps) {
  const { lines, add } = usePosCartStore();
  const index = useMemo(() => buildIndex(catalog), [catalog]);
  const role = useSessionStore((state) => state.user?.role);
  const settings = useBusinessSettings();
  // Solo el vendedor tiene tope; si los ajustes no cargan, no se avisa (la API valida igual).
  const maxDiscountBp = role !== undefined && !isAdminRole(role) ? (settings.data?.maxSellerDiscountBp ?? null) : null;
  const rows = useMemo(() => priceCart(lines, index, maxDiscountBp), [lines, index, maxDiscountBp]);
  const totals = cartTotals(rows);
  const [product, setProduct] = useState<PosProduct | null>(null);
  const [service, setService] = useState<PosService | null>(null);
  const [custom, setCustom] = useState(false);
  const [dialog, setDialog] = useState<ActiveDialog>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [sold, setSold] = useState<{ sale: SaleDetail; phone: string } | null>(null);

  const unitsOf = (kind: 'product' | 'service', id: number): number =>
    lines.reduce((sum, line) => {
      if (line.kind !== kind) return sum;
      const lineId = line.kind === 'product' ? line.productId : line.kind === 'service' ? line.serviceId : -1;
      return lineId === id ? sum + line.quantity : sum;
    }, 0);

  const open = (next: Exclude<ActiveDialog, null>) => {
    setCartOpen(false);
    setDialog(next);
  };
  const ready = cartBlockers(rows).length === 0;
  const cart = <CartPanel rows={rows} maxDiscountBp={maxDiscountBp} onCharge={() => open('payment')} onOrder={() => open('order')} />;

  return (
    <div className="grid gap-4 pb-24 lg:grid-cols-[minmax(0,1fr)_26rem] lg:pb-0">
      <CatalogPanel catalog={catalog} kind={location.kind} onPickProduct={setProduct} onPickService={setService} onCustom={() => setCustom(true)} />
      <aside className="hidden lg:block">{cart}</aside>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-[#0a6aa8]/30 bg-card p-3 lg:hidden">
        <Button size="lg" className="min-h-14 w-full justify-between text-lg" onClick={() => setCartOpen(true)} disabled={lines.length === 0}>
          <span className="flex items-center gap-2">
            <ShoppingBag aria-hidden="true" /> Ticket ({cartUnits(lines)})
          </span>
          <span className="tabular-nums">{formatPEN(totals.totalCents)}</span>
        </Button>
      </div>
      <Sheet open={cartOpen} onOpenChange={setCartOpen}>
        <SheetContent className="w-full max-w-md overflow-y-auto tx-blanca p-3">
          <SheetTitle className="sr-only">Ticket</SheetTitle>
          {cart}
        </SheetContent>
      </Sheet>

      <ProductPicker product={product} unitsInCart={product ? unitsOf('product', product.id) : 0} onAdd={add} onClose={() => setProduct(null)} />
      <ServicePicker service={service} unitsInCart={service ? unitsOf('service', service.id) : 0} onAdd={add} onClose={() => setService(null)} />
      <CustomLineDialog open={custom} onAdd={add} onClose={() => setCustom(false)} />
      <PaymentDialog
        open={dialog === 'payment' && ready}
        totalCents={totals.totalCents}
        lines={lines}
        methods={methods}
        locationId={adminLocationId}
        onClose={() => setDialog(null)}
        onSold={(sale, phone) => {
          setSold({ sale, phone });
          onSold();
        }}
      />
      <OrderFromCartDialog
        open={dialog === 'order' && ready}
        totalCents={totals.totalCents}
        lines={lines}
        methods={methods}
        locationId={adminLocationId}
        onClose={() => setDialog(null)}
      />
      <ReceiptDialog sale={sold?.sale ?? null} customerPhone={sold?.phone} onClose={() => setSold(null)} title="Venta registrada" />
    </div>
  );
}
