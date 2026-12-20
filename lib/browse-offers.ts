/** Presentación únicamente: una condición textual nunca reserva ni altera un pago. */
export function dealBookingRequirement(terms: string | null | undefined): 'required' | 'not-required' | 'unspecified' {
  const text = (terms || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const no = /\b(?:no\s+(?:se\s+)?(?:requiere|necesita)|sin)\s+(?:una?\s+)?(?:reserva(?:cion)?|cita)\b/;
  const exempt = no.test(text);
  const yes = /\b(?:requiere|necesita|es necesario|es obligatorio)\s+(?:una?\s+)?(?:reserva(?:cion)?|reservar|cita)\b|\b(?:reserva(?:cion)?|cita)\s+(?:requerida|obligatoria)\b/;
  const required = yes.test(text.replace(no, ''));
  return required && exempt ? 'unspecified' : required ? 'required' : exempt ? 'not-required' : 'unspecified';
}

export function isVoucherExpired(date: string | null | undefined, now: number = Date.now()): boolean {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const end = Date.parse(date + 'T23:59:59.999-04:00');
  return Number.isFinite(end) && now > end;
}

export function prOfferDeadline(date: string, showTime = false) {
  const parsed = new Date(/^\d{4}-\d{2}-\d{2}$/.test(date) ? date + 'T12:00:00-04:00' : date);
  if (!Number.isFinite(parsed.getTime())) return '';
  const base: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Puerto_Rico' };
  return parsed.toLocaleString('es-PR', showTime ? { ...base, hour: 'numeric', minute: '2-digit' } : base);
}
