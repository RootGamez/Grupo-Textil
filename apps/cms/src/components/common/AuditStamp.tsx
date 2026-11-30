import { auditStampLines, type AuditGender, type AuditStampInput } from '@fa/shared';
import { cn } from '../../lib/utils';

type AuditStampProps = { className?: string } & (
  | {
      /** Cualquier registro con `createdAt`/`createdByName` y, si es editable, `editedAt`/`editedByName`. */
      record: AuditStampInput;
      /** Concordancia: 'f' (Creada/Editada: venta) o 'm' (Creado/Editado: egreso, pedido, movimiento). */
      gender: AuditGender;
      lines?: undefined;
    }
  | {
      /** Líneas ya armadas (p. ej. `cashStampLines` para cajas: Abierta/Cerrada). */
      lines: string[];
      record?: undefined;
      gender?: undefined;
    }
);

/**
 * Firma discreta de autoría al pie de un registro: quién lo creó y, si se
 * editó, quién y cuándo lo editó por última vez (hora de Lima). Texto chico y
 * atenuado; no es interactivo.
 */
export function AuditStamp({ record, gender, lines, className }: AuditStampProps) {
  const text = lines ?? auditStampLines(record, gender);
  return (
    <p className={cn('text-xs leading-snug tabular-nums text-text-muted [text-wrap:pretty]', className)} data-testid="audit-stamp">
      {text.map((line) => (
        <span key={line} className="block">
          {line}
        </span>
      ))}
    </p>
  );
}
