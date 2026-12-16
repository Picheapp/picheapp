import { ActBtn, Chip, Empty, Kpis, Sec } from '@/components/Dash';
import { db, fdate, getSettings, money, requireSession } from '@/lib/auth';
import { hasStripe } from '@/lib/stripe';
import { myListings } from '@/lib/panel';
import { adAction, createAd } from '@/app/actions/pro';
import PanelShell, { ListingSelect } from '../PanelShell';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Anuncios — Pichea' };

type A = { id: string; listing_id: string; placement: string; headline: string; days: number; budget: number; status: string; views: number; clicks: number; starts: string | null; ends: string | null };

export default async function Anuncios({ searchParams }: { searchParams: Promise<{ pendiente?: string; error?: string; pago?: string }> }) {
  const sp = await searchParams;
  const se = await requireSession('/panel/anuncios');
  const listings = await myListings(se);
  const st = await getSettings();
  const perDay = Number(st.ad_price_day) || 3;
  const c = db();
  let ads: A[] = [];
  if (c && listings.length) {
    const { data } = await c.from('ad_campaigns').select('id,listing_id,placement,headline,days,budget,status,views,clicks,starts,ends').in('listing_id', listings.map((l) => l.id)).order('created_at', { ascending: false });
    ads = (data as A[]) || [];
  }
  const name = (id: string) => listings.find((l) => l.id === id)?.name || '';
  const views = ads.reduce((n, a) => n + a.views, 0);
  const clicks = ads.reduce((n, a) => n + a.clicks, 0);
  return (
    <PanelShell
      se={se}
      tab="anuncios"
      subtitle="Sal primero en el home o en la búsqueda"
      ok={sp.pendiente ? 'Anuncio enviado. Pichea lo revisa y lo activa (pago en Billetera).' : sp.pago ? 'Pago recibido, tu anuncio está activo.' : null}
      error={sp.error ? 'Escribe el título del anuncio.' : null}
      empty={!listings.length}
    >
      <Sec>
        <Kpis
          items={[
            { label: 'Activos', value: ads.filter((a) => a.status === 'active').length, color: '#1E6B3E' },
            { label: 'Impresiones', value: views },
            { label: 'Clics', value: clicks, hint: views ? `${((clicks / views) * 100).toFixed(1)}% CTR` : undefined },
          ]}
        />
      </Sec>
      <Sec title="Nueva campaña">
        <form action={createAd} className="form panel">
          <ListingSelect listings={listings} />
          <div className="field">
            <label htmlFor="headline">Título del anuncio</label>
            <input id="headline" name="headline" required maxLength={80} placeholder="2x1 en mofongos todo el weekend" />
          </div>
          <div className="row gap-8">
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="placement">Dónde sale</label>
              <select id="placement" name="placement">
                <option value="home">Banner en el home</option>
                <option value="search">Primero en búsquedas</option>
              </select>
            </div>
            <div className="field" style={{ width: 100 }}>
              <label htmlFor="days">Días</label>
              <input id="days" name="days" type="number" min={1} max={60} defaultValue={7} />
            </div>
          </div>
          <div className="field">
            <label htmlFor="keywords">Palabras clave (búsqueda)</label>
            <input id="keywords" name="keywords" maxLength={200} placeholder="mofongo, comida criolla, bayamón" />
          </div>
          <div className="field">
            <label htmlFor="imagen">Imagen del banner (opcional)</label>
            <input id="imagen" name="imagen" type="file" accept="image/*" />
          </div>
          <button className="cta" type="submit">
            {hasStripe() ? 'Pagar y lanzar' : 'Enviar campaña'} · {money(perDay)}/día
          </button>
        </form>
      </Sec>
      <Sec title="Tus campañas" last>
        {ads.length === 0 ? (
          <Empty>Sin campañas todavía.</Empty>
        ) : (
          <div className="dlist">
            {ads.map((a) => (
              <div key={a.id} className="drow">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b>{a.headline}</b> <Chip status={a.status} />
                  <div className="sub">
                    {name(a.listing_id)} · {a.placement === 'home' ? 'Home' : 'Búsqueda'} · {a.days} días · {money(a.budget)}
                    {a.ends ? ` · hasta ${fdate(a.ends)}` : ''} · {a.views} vistas · {a.clicks} clics
                  </div>
                </div>
                {a.status === 'active' && <ActBtn action={adAction} fields={{ id: a.id, action: 'end' }} label="Terminar" kind="ghost" />}
              </div>
            ))}
          </div>
        )}
      </Sec>
    </PanelShell>
  );
}
