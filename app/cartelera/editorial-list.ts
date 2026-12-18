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
  const isTicketera = event.source === 'Ticketera' && url.hostname === 'www.ticketera.com' && url.pathname.startsWith('/events/detail/');
  const isPrticket = event.source === 'PRticket' && url.hostname === 'boletos.prticket.com' && url.pathname.startsWith('/events/');
  return { href: event.url, label: isTicketera || isPrticket ? `Comprar en ${event.source}` : 'Ver información oficial' };
}
