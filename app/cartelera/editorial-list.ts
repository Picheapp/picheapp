type Native = { id: string; starts_at: string };
type Editorial = { slug: string; startsAt: string; endsAt: string };

export function sortUpcomingEvents<N extends Native, E extends Editorial>(native: N[], editorial: E[], now = Date.now()) {
  const rows = [
    ...native.map(event => ({ kind: 'native' as const, event, date: Date.parse(event.starts_at) })),
    ...editorial
      .filter(event => Date.parse(event.endsAt) > now)
      .map(event => ({ kind: 'editorial' as const, event, date: Date.parse(event.startsAt) })),
  ];
  return rows.filter(row => Number.isFinite(row.date)).sort((a, b) => a.date - b.date);
}

export function sourceAction(event: { source: string; url: string }) {
  const url = new URL(event.url);
  if (url.protocol !== 'https:') throw new Error('Las fuentes requieren HTTPS');
  const isTicketera = event.source === 'Ticketera' && url.hostname === 'www.ticketera.com' && url.pathname.startsWith('/events/');
  const isPrticket = event.source === 'PRticket' && url.hostname === 'boletos.prticket.com' && url.pathname.startsWith('/events/');
  const isBoletera = event.source === 'Boletera' && url.hostname === 'boletos.boletera.net' && url.pathname.startsWith('/e/');
  if (event.source === 'Eventivate' && url.hostname === 'eventivate.com') return { href: event.url, label: 'Ver inscripción en Eventivate' };
  if (event.source === 'Platea PR' && url.hostname === 'www.plateapr.com') return { href: event.url, label: 'Ver detalles en Platea PR' };
  return { href: event.url, label: isTicketera || isPrticket || isBoletera ? `Comprar en ${event.source}` : 'Ver información oficial' };
}
