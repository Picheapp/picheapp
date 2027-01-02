import { NextStep } from '@/components/NextStep';
import { db, featureOn } from '@/lib/auth';
import { events as editorialEvents } from '@/app/cartelera/events';
import { editorialPhotos } from '@/app/cartelera/editorial-photos';
import { agendaCategory, eventPins } from './event-pins';
import TopBar from '@/components/TopBar';
import { getListings, getListingCategoryCounts } from '@/lib/db';
import { categories } from '@/lib/data';
import { townCoords, validPoint } from '@/lib/towns';
import { mapListingPhoto } from './map-catalog';
import { weekOf } from '@/lib/hours';
import MapView, { type Pin } from './MapView';

export const revalidate = 300;
export const metadata = { title: 'Mapa — Pichea', description: 'Negocios y próximos eventos de Puerto Rico en el mapa.' };

export default async function Mapa({ searchParams }: { searchParams: Promise<{ categoria?: string }> }) {
  const params = await searchParams;
  const [listings, showEvents, counts] = await Promise.all([getListings(), featureOn('feature_events'), getListingCategoryCounts()]);
  const now = Date.now();
  const pins: Pin[] = [];
  for (const l of listings) {
    const exact = validPoint(l.lat, l.lng);
    const fallback = exact ? null : townCoords(l.town) || townCoords(l.address);
    const point = exact || fallback;
    if (!point) continue;
    const [lat, lng] = point;
    const cat = categories.find((c) => c.slug === l.category);
    pins.push({ id: `business:${l.id}`, href: `/negocio/${encodeURIComponent(l.id)}`, kind: 'business', name: l.name, type: l.type, town: l.town, lat, lng, cat: l.category, color: cat?.fg || '#2b2b2b', approximate: !exact, week: weekOf(l), photo: mapListingPhoto(l.photo_url, l.gallery), icon: cat?.icon });
  }
  const businessCount = pins.length;
  if (showEvents) {
    let native: Parameters<typeof eventPins>[0] = [];
    try {
      const c = db();
      if (c) {
        const { data, error } = await c.from('events')
          .select('id,title,venue,town,starts_at,status,photo_url')
          .eq('status', 'approved').gte('starts_at', new Date(now).toISOString())
          .order('starts_at', { ascending: true }).limit(100);
        if (!error && data) native = data;
      }
    } catch { /* Keep the editorial agenda available if the DB is unavailable. */ }
    const agenda = editorialEvents.map(e => ({ ...e, poster: e.poster || editorialPhotos[e.slug]?.path }))
      .sort((a,b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
    pins.push(...eventPins(native, agenda, townCoords, now));
  }
  const eventCount = pins.length - businessCount;
  const cats = categories.filter((c) => counts[c.slug] || pins.some((p) => p.cat === c.slug)).map((c) => ({ slug: c.slug, label: c.slug === 'eventos' && eventCount ? 'Lugares de eventos' : c.label, icon: c.icon, bg: c.bg, fg: c.fg }));
  if (eventCount) {
    const catalog = categories.find((c) => c.slug === 'eventos');
    cats.unshift({ slug: agendaCategory, label: 'Eventos', icon: catalog?.icon || 'grid', bg: '#EDE9FE', fg: '#5B21B6' });
  }
  return (
    <>
      <TopBar title="Mapa" back="/" />
      <section className="section" style={{ paddingBottom: 28 }}>
        <details style={{marginBottom:10}}><summary style={{padding:'12px 0',cursor:'pointer'}}>Cómo buscar en el mapa</summary>
        <NextStep title="Explora una zona" hint="Elige una categoría, mueve el mapa y toca «Buscar en esta zona». Para ver lugares cercanos, toca «Cerca de mí» y permite el acceso a tu ubicación." actions={[["Ver directorio","/explorar"]]} /></details>
        <MapView pins={pins} cats={cats} initialCategory={cats.find(c => c.slug === params.categoria)?.slug ?? ''} />
        <p className="sub">{businessCount} {businessCount === 1 ? 'negocio' : 'negocios'}{eventCount ? ` · ${eventCount} ${eventCount === 1 ? 'evento' : 'eventos'}` : ''} en el mapa. Los puntos marcados como aproximados indican el pueblo. Consulta el recinto en la ficha.</p>
      </section>
    </>
  );
}
