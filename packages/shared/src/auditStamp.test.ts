import { describe, expect, it } from 'vitest';
import { auditStampLines, cashStampLines, formatAuditDateTime } from './auditStamp';

describe('formatAuditDateTime', () => {
  it('pasa UTC a la hora de Lima (UTC-5) en español', () => {
    expect(formatAuditDateTime('2026-11-30 22:42:00')).toBe('30 nov 2026, 17:42');
  });

  it('cruza al día anterior cuando en Lima aún no amanece', () => {
    expect(formatAuditDateTime('2026-03-01 02:05:00')).toBe('28 feb 2026, 21:05');
    expect(formatAuditDateTime('2027-01-01 04:00:00')).toBe('31 dic 2026, 23:00');
  });

  it('devuelve el texto original si no es una fecha de D1', () => {
    expect(formatAuditDateTime('')).toBe('');
    expect(formatAuditDateTime('ayer')).toBe('ayer');
  });
});

describe('cashStampLines', () => {
  const open = { openedAt: '2026-11-30 13:00:00', openedByName: 'Ana' };

  it('caja abierta: solo quién la abrió', () => {
    expect(cashStampLines({ ...open, closedAt: null, closedByName: null })).toEqual(['Abierta por Ana · 30 nov 2026, 08:00']);
  });

  it('caja cerrada: apertura y cierre con su responsable', () => {
    expect(cashStampLines({ ...open, closedAt: '2026-12-01 01:30:00', closedByName: 'Luis' })).toEqual([
      'Abierta por Ana · 30 nov 2026, 08:00',
      'Cerrada por Luis · 30 nov 2026, 20:30',
    ]);
  });
});

describe('auditStampLines', () => {
  const base = { createdAt: '2026-11-30 22:42:00', createdByName: 'Ana' };

  it('solo creación si nunca se editó', () => {
    expect(auditStampLines(base, 'f')).toEqual(['Creada por Ana · 30 nov 2026, 17:42']);
    expect(auditStampLines({ ...base, editedAt: null }, 'm')).toEqual(['Creado por Ana · 30 nov 2026, 17:42']);
  });

  it('añade la última edición con su editor y concuerda el género', () => {
    const lines = auditStampLines({ ...base, editedAt: '2026-12-01 15:00:00', editedByName: 'Luis' }, 'm');
    expect(lines).toEqual(['Creado por Ana · 30 nov 2026, 17:42', 'Editado por Luis · 1 dic 2026, 10:00']);
  });

  it('omite "por" cuando el autor ya no existe', () => {
    expect(auditStampLines({ ...base, createdByName: null, editedAt: '2026-12-01 15:00:00' }, 'f')).toEqual([
      'Creada · 30 nov 2026, 17:42',
      'Editada · 1 dic 2026, 10:00',
    ]);
  });
});
