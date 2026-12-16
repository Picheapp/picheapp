import TopBar from '@/components/TopBar';
import { getListings } from '@/lib/db';
import { categories } from '@/lib/data';
import { jitter, townCoords } from '@/lib/towns';
import MapView, { type Pin } from './MapView';

export const revalidate = 300;
export const metadata = { title: 'Mapa — Pichea', description: 'Negocios de Puerto Rico en el mapa.' };

export default async function Mapa() {
  const listings = await getListings();
  const pins: Pin[] = [];
  for (const l of listings) {
    const exact = l.lat && l.lng ? ([Number(l.lat), Number(l.lng)] as [number, number]) : null;
    const t = exact || townCoords(l.town) || townCoords(l.address);
    if (!t) continue;
    const [lat, lng] = exact || jitter(l.id, t);
    const cat = categories.find((c) => c.slug === l.category);
    pins.push({ id: l.id, name: l.name, type: l.type, town: l.town, lat, lng, cat: l.category, color: cat?.fg || '#2b2b2b' });
  }
  const cats = categories.filter((c) => pins.some((p) => p.cat === c.slug)).map((c) => ({ slug: c.slug, label: c.label, icon: c.icon, bg: c.bg, fg: c.fg }));
  return (
    <>
      <TopBar title="Mapa" back="/" />
      <section className="section" style={{ paddingBottom: 28 }}>
        <MapView pins={pins} cats={cats} />
        <p className="sub">Ubicación exacta cuando el negocio la tiene; si no, aproximada por pueblo. {pins.length} negocios en el mapa.</p>
      </section>
    </>
  );
}
