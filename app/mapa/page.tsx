import { NextStep } from '@/components/NextStep';
import { db, featureOn } from '@/lib/auth';
import { events as editorialEvents } from '@/app/cartelera/events';
import { editorialPhotos } from '@/app/cartelera/editorial-photos';
import { agendaCategory, eventPins } from './event-pins';
import TopBar from '@/components/TopBar';
import { getMapCatalogPage } from './map-data';
import { categories } from '@/lib/data';
import { townCoords } from '@/lib/towns';
import MapView, { type Pin } from './MapView';

export const revalidate = 300;
export const metadata = { title: 'Mapa — Pichea', description: 'Negocios y próximos eventos de Puerto Rico en el mapa.' };

export default async function Mapa({ searchParams }: { searchParams: Promise<{ categoria?: string }> }) {
  const params = await searchParams;
  const [catalog, showEvents] = await Promise.all([getMapCatalogPage().catch(() => ({ pins: [] as Pin[], next: '' })), featureOn('feature_events')]);
  const now = Date.now();
  const pins: Pin[] = [...catalog.pins];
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
  const cats = categories.map((c) => ({ slug: c.slug, label: c.slug === 'eventos' && eventCount ? 'Lugares de eventos' : c.label, icon: c.icon, bg: c.bg, fg: c.fg }));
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
        <MapView pins={pins} nextCursor={catalog.next} cats={cats} initialCategory={cats.find(c => c.slug === params.categoria)?.slug ?? ''} />
        <p className="sub">Los puntos aproximados indican el pueblo. Consulta la ubicación publicada en la ficha.</p>
      </section>
    </>
  );
}
