import Link from 'next/link';
import { ActBtn, Empty, Sec } from '@/components/Dash';
import { db, requireSession } from '@/lib/auth';
import { myListings } from '@/lib/panel';
import { addStory, deleteStory, savePageContent } from '@/app/actions/pro';
import PanelShell from '../PanelShell';
import ServicesEditor from './ServicesEditor';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Mi página — Pichea' };

type St = { id: string; url: string; kind: string; caption: string | null; expires_at: string };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ id?: string; ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const se = await requireSession('/panel/pagina');
  const listings = await myListings(se);
  const current = listings.find((l) => l.id === sp.id) || listings[0];
  const c = db();
  let l: Record<string, unknown> | null = null;
  let stories: St[] = [];
  if (c && current) {
    const [a, b] = await Promise.all([
      c.from('listings').select('*').eq('id', current.id).maybeSingle(),
      c.from('stories').select('id,url,kind,caption,expires_at').eq('listing_id', current.id).gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }),
    ]);
    l = a.data as Record<string, unknown> | null;
    stories = (b.data as St[]) || [];
  }
  const rules = l?.booking_rules as {minimum?:number; guests?:number; fee?:number; instant?:boolean} | undefined;
  const ok = sp.ok === 'historia' ? 'Historia publicada por 24 horas.' : sp.ok ? 'Tu página se actualizó.' : null;
  return (
    <PanelShell se={se} tab="pagina" subtitle="Lo que tus clientes ven en tu perfil" ok={ok} error={sp.error === 'google' ? 'El Google Place ID no parece válido. Revísalo o deja el campo vacío.' : sp.error ? 'Sube una foto o un video (máx. 25 MB).' : null} empty={!listings.length}>
      {listings.length > 1 && (
        <Sec>
          <div className="hscroll" style={{ gap: 8 }}>
            {listings.map((x) => (
              <Link key={x.id} href={`/panel/pagina?id=${x.id}`} className={`pill-btn${x.id === current?.id ? ' on' : ''}`} style={{ display: 'inline-flex', alignItems: 'center' }}>
                {x.name}
              </Link>
            ))}
          </div>
        </Sec>
      )}
      {l && current && (
        <>
          <Sec title="Historias (24 horas)">
            <p className="sub" style={{ marginTop: 0 }}>Fotos o videos cortos que salen en tu perfil y en el inicio de Pichea por 24 horas. Ideal para especiales del día.</p>
            <form action={addStory} className="form panel">
              <input type="hidden" name="listing_id" value={current.id} />
              <div className="field">
                <label htmlFor="archivo">Foto o video</label>
                <input id="archivo" name="archivo" type="file" accept="image/*,video/*" required />
              </div>
              <div className="field">
                <label htmlFor="caption">Texto (opcional)</label>
                <input id="caption" name="caption" maxLength={140} placeholder="Especial de hoy: 2x1 en tacos" />
              </div>
              <button className="cta" type="submit">
                Publicar historia
              </button>
            </form>
            {stories.length > 0 && (
              <div className="hscroll" style={{ gap: 10 }}>
                {stories.map((st) => (
                  <div key={st.id} style={{ width: 110, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {st.kind === 'video' ? (
                      <video src={st.url} muted playsInline style={{ width: 110, height: 160, objectFit: 'cover', borderRadius: 14, background: '#000' }} />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={st.url} alt="" style={{ width: 110, height: 160, objectFit: 'cover', borderRadius: 14 }} />
                    )}
                    <ActBtn action={deleteStory} fields={{ id: st.id }} label="Borrar" kind="red" />
                  </div>
                ))}
              </div>
            )}
          </Sec>

          <form action={savePageContent}>
            <input type="hidden" name="listing_id" value={current.id} />
            {Boolean(l.bookable) && 'booking_rules' in l && <Sec title="Reglas de reserva">
              <div className="form panel">
                <input type="hidden" name="rules" value="1"/>
                <label className="field">Personas por reserva (máximo)<input type="number" name="max_guests" min={1} max={50} defaultValue={rules?.guests ?? 50} required/></label>
                {l.booking_mode === 'range' && <label className="field">Noches mínimas<input type="number" name="minimum" min={1} max={30} defaultValue={rules?.minimum ?? 1} required/></label>}
                <label className="field">Cargo obligatorio por reserva ($)<input type="number" name="required_fee" min={0} max={10000} step="0.01" defaultValue={rules?.fee ?? 0} required/></label>
                <label><input type="checkbox" name="instant" defaultChecked={rules?.instant}/> Confirmar automáticamente las reservas disponibles</label>
              </div>
            </Sec>}
            <Sec title="Servicios y precios">
              <ServicesEditor initial={(l.services as { name: string; price: number | null }[]) || []} />
            </Sec>
            <Sec title="Videos y reels">
              <div className="field">
                <label htmlFor="videos">Enlaces de YouTube, Instagram Reels, TikTok o Facebook (uno por línea)</label>
                <textarea id="videos" name="videos" rows={4} defaultValue={((l.videos as string[]) || []).join('\n')} placeholder={'https://www.instagram.com/reel/...\nhttps://www.tiktok.com/@tu-negocio/video/...'} />
              </div>
            </Sec>
            <Sec title="Reseñas de Google y redes">
              <div className="field">
                <label htmlFor="google_url">Enlace de tu negocio en Google (para ver y dejar reseñas)</label>
                <input id="google_url" name="google_url" defaultValue={(l.google_url as string) || ''} placeholder="https://g.page/r/... o https://maps.app.goo.gl/..." />
              </div>
              <div className="field">
                <label htmlFor="google_place_id">Google Place ID (para mostrar reseñas)</label>
                <input id="google_place_id" name="google_place_id" defaultValue={(l.google_place_id as string) || ''} placeholder="ChIJ..." maxLength={255} autoComplete="off" />
              </div>
              <p className="sub" style={{ margin: 0 }}>
                El enlace anterior sirve para que te dejen reseñas. El Place ID conecta la calificación y reseñas públicas de Google. Puedes encontrarlo en <a href="https://developers.google.com/maps/documentation/places/web-service/place-id" target="_blank" rel="noopener noreferrer">la guía oficial de Google</a>.
              </p>
              <div className="row gap-8" style={{ flexWrap: 'wrap' }}>
                <div className="field" style={{ flex: 1, minWidth: 140 }}>
                  <label htmlFor="instagram">Instagram</label>
                  <input id="instagram" name="instagram" defaultValue={(l.instagram as string) || ''} placeholder="@tunegocio" />
                </div>
                <div className="field" style={{ flex: 1, minWidth: 140 }}>
                  <label htmlFor="facebook">Facebook</label>
                  <input id="facebook" name="facebook" defaultValue={(l.facebook as string) || ''} placeholder="tunegocio" />
                </div>
                <div className="field" style={{ flex: 1, minWidth: 140 }}>
                  <label htmlFor="tiktok">TikTok</label>
                  <input id="tiktok" name="tiktok" defaultValue={(l.tiktok as string) || ''} placeholder="@tunegocio" />
                </div>
              </div>
            </Sec>
            <Sec last>
              <button className="cta" type="submit">
                Guardar mi página
              </button>
              <div className="row gap-8" style={{ flexWrap: 'wrap' }}>
                <Link href={`/panel/editar/${current.id}`} className="btn-s ghost">
                  Fotos, galería, horario y datos
                </Link>
                <Link href={`/negocio/${current.id}`} className="btn-s ghost">
                  Ver mi página
                </Link>
              </div>
            </Sec>
          </form>
        </>
      )}
      {!l && listings.length > 0 && <Empty>No se pudo cargar tu negocio.</Empty>}
    </PanelShell>
  );
}
