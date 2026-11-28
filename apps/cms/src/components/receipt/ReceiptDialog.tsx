import { useMemo, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { MessageCircle, Printer } from 'lucide-react';
import type { SaleDetail } from '@fa/shared';
import { usePaymentMethods } from '../../lib/ops/hooks';
import { buildReceiptData, receiptWhatsappUrl } from '../../lib/receiptData';
import { Button } from '../ui/Button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/dialog';
import { SegmentedControl } from '../ui/SegmentedControl';
import { ReceiptView, type PaperWidth } from './ReceiptView';

const WIDTH_KEY = 'fa-cms-receipt-width';

function readWidth(): PaperWidth {
  try {
    return window.localStorage.getItem(WIDTH_KEY) === '58' ? 58 : 80;
  } catch {
    return 80;
  }
}

interface ReceiptDialogProps {
  sale: SaleDetail | null;
  onClose: () => void;
  /** Teléfono del cliente para abrir el chat directo en WhatsApp. */
  customerPhone?: string;
  /** Acciones extra al pie (p. ej. "Anular venta"). */
  footer?: ReactNode;
  title?: string;
}

/** Vista previa de la nota de venta + imprimir (58/80 mm) + compartir por WhatsApp. */
export function ReceiptDialog({ sale, onClose, customerPhone, footer, title = 'Nota de venta' }: ReceiptDialogProps) {
  const { methods } = usePaymentMethods();
  const [width, setWidth] = useState<PaperWidth>(readWidth);
  const data = useMemo(() => (sale ? buildReceiptData(sale, methods) : null), [sale, methods]);

  function changeWidth(value: string) {
    const next: PaperWidth = value === '58' ? 58 : 80;
    setWidth(next);
    try {
      window.localStorage.setItem(WIDTH_KEY, String(next));
    } catch {
      /* sin persistencia: se ignora a propósito */
    }
  }

  return (
    <Dialog open={sale !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-md overflow-y-auto">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="sr-only">Vista previa para imprimir o compartir.</DialogDescription>
        {data && (
          <>
            <div className="overflow-x-auto rounded-lg border-2 border-dashed border-border bg-white py-2">
              <ReceiptView data={data} width={width} />
            </div>
            <SegmentedControl
              aria-label="Ancho del papel"
              fullWidth
              value={String(width)}
              onValueChange={changeWidth}
              options={[
                { value: '58', label: 'Papel 58 mm' },
                { value: '80', label: 'Papel 80 mm' },
              ]}
            />
            <div className="grid grid-cols-2 gap-2">
              <Button size="lg" onClick={() => window.print()}>
                <Printer aria-hidden="true" /> Imprimir
              </Button>
              <Button size="lg" variant="outline" asChild>
                <a href={receiptWhatsappUrl(data, customerPhone)} target="_blank" rel="noreferrer">
                  <MessageCircle aria-hidden="true" /> WhatsApp
                </a>
              </Button>
            </div>
            {footer}
            {createPortal(
              <div className="nv-print-only">
                <style>{`@page { size: ${width}mm auto; margin: 0; }`}</style>
                <ReceiptView data={data} width={width} />
              </div>,
              document.body,
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
