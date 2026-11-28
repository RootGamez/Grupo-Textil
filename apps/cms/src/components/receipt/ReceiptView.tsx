import { formatPEN } from '@fa/shared';
import type { ReceiptData, ReceiptLine } from '../../lib/receiptData';
import './receipt.css';

export type PaperWidth = 58 | 80;

function LineRow({ line }: { line: ReceiptLine }) {
  return (
    <div className="nv-line">
      <div className="nv-line-top">
        <span>
          {line.quantity} × {line.description}
        </span>
        <span>{formatPEN(line.totalCents)}</span>
      </div>
      {line.detail && <div className="nv-detail">{line.detail}</div>}
      <div className="nv-detail">
        {line.listUnitCents !== null && <span className="nv-list-price">{formatPEN(line.listUnitCents)}</span>}{' '}
        {formatPEN(line.unitCents)} c/u
      </div>
    </div>
  );
}

function Totals({ data }: { data: ReceiptData }) {
  const showDiscount = data.discountCents !== 0;
  return (
    <dl className="nv-totals">
      {showDiscount && (
        <>
          <dt>Precio de lista</dt>
          <dd>{formatPEN(data.listTotalCents)}</dd>
          <dt>{data.discountCents > 0 ? 'Descuento' : 'Recargo'}</dt>
          <dd>
            {data.discountCents > 0 ? '-' : ''}
            {formatPEN(Math.abs(data.discountCents))}
          </dd>
        </>
      )}
      <dt className="nv-grand">TOTAL</dt>
      <dd className="nv-grand">{formatPEN(data.totalCents)}</dd>
      <dt>Pago</dt>
      <dd>{data.paymentLabel}</dd>
      {data.cashReceivedCents !== null && (
        <>
          <dt>Recibido</dt>
          <dd>{formatPEN(data.cashReceivedCents)}</dd>
          <dt>Vuelto</dt>
          <dd>{formatPEN(data.changeCents ?? 0)}</dd>
        </>
      )}
    </dl>
  );
}

interface ReceiptViewProps {
  data: ReceiptData;
  width?: PaperWidth;
}

/** NOTA DE VENTA: documento interno. Nunca se llama "boleta". */
export function ReceiptView({ data, width = 80 }: ReceiptViewProps) {
  return (
    <article className="nv-receipt" data-width={width} aria-label={`${data.title} ${data.receiptNumber}`}>
      <div className="nv-center">
        <div className="nv-brand">{data.businessName}</div>
        <div>RUC {data.ruc}</div>
        <div>{data.address}</div>
        <div>Tel. {data.phone}</div>
        <div className="nv-title">{data.title}</div>
        <div className="nv-number">{data.receiptNumber}</div>
      </div>
      {data.isVoided && <div className="nv-void">ANULADA</div>}
      <hr className="nv-rule" />
      <dl className="nv-meta">
        <dt>Puesto</dt>
        <dd>{data.stallName}</dd>
        <dt>Fecha</dt>
        <dd>{data.dateText}</dd>
        {data.sellerName && (
          <>
            <dt>Atendió</dt>
            <dd>{data.sellerName}</dd>
          </>
        )}
        {data.customerName && (
          <>
            <dt>Cliente</dt>
            <dd>{data.customerName}</dd>
          </>
        )}
        {data.customerDocument && (
          <>
            <dt>Doc.</dt>
            <dd>{data.customerDocument}</dd>
          </>
        )}
      </dl>
      <hr className="nv-rule" />
      {data.lines.map((line, index) => (
        <LineRow key={`${line.description}-${index}`} line={line} />
      ))}
      <hr className="nv-rule" />
      <Totals data={data} />
      {data.isVoided && data.voidReason && <div className="nv-detail">Motivo de anulación: {data.voidReason}</div>}
      <hr className="nv-rule" />
      <p className="nv-legend">{data.legend}</p>
      <p className="nv-legend">¡Gracias por tu compra!</p>
    </article>
  );
}
