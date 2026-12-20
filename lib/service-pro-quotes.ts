export const SERVICE_PRO_PILOT = [
  { slug: 'plomero', label: 'Plomería' },
  { slug: 'aire-acondicionado', label: 'Aire acondicionado' },
  { slug: 'lavado-a-presion', label: 'Lavado a presión' },
] as const;

export const AREA_METRO_TOWNS = ['San Juan', 'Bayamón', 'Carolina', 'Guaynabo', 'Trujillo Alto', 'Cataño', 'Toa Baja'] as const;

const HEADER = 'Pichea · Cotización';
const TIMING = 'Disponibilidad propuesta:';
const NOTES = 'Notas adicionales:';
export const QUOTE_LIMITS = { scope: 520, timing: 180, notes: 180 } as const;
type QuoteFields = { scope?: string; timing?: string; notes?: string };

function bounded(value: string | undefined, limit: number) {
  return (value || '').replace(/\r\n?/g, '\n').trim().slice(0, limit);
}

function safeSection(value: string | undefined, limit: number) {
  // Keep supplier line breaks, but don't allow input to look like our section separators.
  return bounded(value, limit).split('\n').map(line =>
    line.startsWith(TIMING) || line.startsWith(NOTES) ? ' ' + line : line
  ).join('\n');
}

export function formatQuoteMessage(fields: QuoteFields) {
  const scope = safeSection(fields.scope, QUOTE_LIMITS.scope);
  const timing = safeSection(fields.timing, QUOTE_LIMITS.timing);
  const notes = safeSection(fields.notes, QUOTE_LIMITS.notes);
  if (!scope && !timing && !notes) return '';
  return `${HEADER}\nAlcance:\n${scope}\n${TIMING}\n${timing}\n${NOTES}\n${notes}`;
}

export function parseQuoteMessage(message: string | null | undefined) {
  const value = (message || '').replace(/\r\n?/g, '\n').trim();
  const header = HEADER + '\nAlcance:\n';
  const timingMarker = '\n' + TIMING + '\n';
  const notesMarker = '\n' + NOTES;
  const at = value.indexOf(timingMarker, header.length - 1);
  const end = value.indexOf(notesMarker, at + timingMarker.length - 1);
  if (!value.startsWith(header) || at < 0 || end < 0) {
    return { scope: value, timing: '', notes: '', legacy: true };
  }
  return {
    scope: value.slice(header.length, at).trim(),
    timing: value.slice(at + timingMarker.length, end).trim(),
    notes: value.slice(end + notesMarker.length).trim(),
    legacy: false,
  };
}
