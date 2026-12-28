import SmartList from '@/components/panel/SmartList';
import { NextStep } from '@/components/NextStep';
import { businessTrialAccess } from '@/lib/business-trial';
import Link from 'next/link';
import { ActBtn, Chip, DTabs, Empty, Kpis, Sec } from '@/components/Dash';
import AdMock from '@/components/AdMock';
import '@/components/admock.css';
import { db, fdate, getSettings, money, requireSession } from '@/lib/auth';
import { hasStripe } from '@/lib/stripe';
import { myListings } from '@/lib/panel';
import { adsReady } from '@/lib/ads';
import { fmt, model as modelOf, offFormats, parsePrices, spentOf, type FormatKey } from '@/lib/adFormats';
import { campaignOwnerAction, createCampaign } from '@/app/actions/ads';
import PanelShell from '../PanelShell';
import AdBuilder from './AdBuilder';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Anuncios — Pichea' };

type A = {
  id: string;
  listing_id: string;
  placement: string;
  headline: string;
  days: number;
  budget: number;
  status: string;
  views: number;
  clicks: number;
  starts: string | null;
  ends: string | null;
  image_url: string | null;
  format?: string | null;
  model?: string | null;
  rate?: number | null;
  cta?: string | null;
  sub?: string | null;
  wa_clicks?: number | null;
  leads?: number | null;
};
type Lead = { id: string; campaign_id: string; listing_id: string; name: string; phone: string; email: string | null; message: string | null; created_at: string };

export default async function Anuncios({ searchParams }: { searchParams: Promise<{ pendiente?: string; error?: string; pago?: string; tab?: string }> }) {
  const sp = await searchParams;
  const se = await requireSession('/panel/anuncios');
  const listings = await myListings(se);
  const [st, ready] = await Promise.all([getSettings(), adsReady()]);
  const prices = parsePrices(st.ad_prices, st.ad_price_day);
  const off = [...offFormats(st.ad_off)];
  // Hasta que el admin active los anuncios nuevos, solo se venden los dos formatos de antes, por día.
  const offNow = ready ? off : (['hero', 'full', 'page', 'bar', 'listing'] as string[]).concat(off);
  const c = db();
  let ads: A[] = [];
  let leads: Lead[] = [];
  const photos: Record<string, string | null> = {};
  if (c && listings.length) {
    const ids = listings.map((l) => l.id);
    const base = 'id,listing_id,placement,headline,days,budget,status,views,clicks,starts,ends,image_url';
    const q = (cols: string) => c.from('ad_campaigns').select(cols).in('listing_id', ids).order('created_at', { ascending: false }) as unknown as Promise<{ data: unknown; error: unknown }>;
    let r = await q(`${base},format,model,rate,cta,sub,wa_clicks,leads`);
    if (r.error) r = await q(base);
    ads = (r.data as A[]) || [];
    const { data: ph } = await c.from('listings').select('id,photo_url').in('id', ids);
    for (const p of (ph as { id: string; photo_url: string | null }[]) || []) photos[p.id] = p.photo_url;
    if (ready) {
      const { data } = await c.from('ad_leads').select('id,campaign_id,listing_id,name,phone,email,message,created_at').in('listing_id', ids).order('created_at', { ascending: false }).limit(200);
      leads = (data as Lead[]) || [];
    }
  }
  const name = (id: string) => listings.find((l) => l.id === id)?.name || '';
  const sum = (k: 'views' | 'clicks' | 'wa_clicks' | 'leads') => ads.reduce((n, a) => n + (Number(a[k]) || 0), 0);
  const spent = ads.filter((a) => a.status !== 'pending' && a.status !== 'rejected').reduce((n, a) => n + spentOf(a), 0);
  const tab = sp.tab === 'clientes' ? 'clientes' : sp.tab === 'nueva' || !ads.length ? 'nueva' : 'campanas';
  const headlineOf = (id: string) => ads.find((a) => a.id === id)?.headline || '';

  const canTryAds = process.env.VERCEL_ENV === 'preview' || await businessTrialAccess(se);
  return (
    <PanelShell
      se={se}
      tab="anuncios"
      subtitle="Escoge dónde sales y paga por día, por vistas, por clics, por WhatsApp o por clientes"
      ok={sp.pendiente ? 'Campaña enviada. Pichea la revisa y la activa cuando se confirme el pago.' : sp.pago ? 'Pago recibido, tu anuncio está activo.' : null}
      error={sp.error ? decodeURIComponent(sp.error) : null}
      empty={!listings.length}
    >
      <Sec>
        <Kpis
          items={[
            { label: 'Activas', value: ads.filter((a) => a.status === 'active').length, color: '#1E6B3E' },
            { label: 'Vistas', value: sum('views').toLocaleString('es-PR') },
            { label: 'Clics', value: sum('clicks').toLocaleString('es-PR'), hint: sum('views') ? `${((sum('clicks') / sum('views')) * 100).toFixed(1)}% de las vistas` : undefined },
            { label: 'WhatsApp', value: sum('wa_clicks') },
            { label: 'Clientes', value: sum('leads') },
            { label: 'Gastado', value: money(Math.round(spent * 100) / 100) },
          ]}
        />
      </Sec>
      <DTabs
        base="/panel/anuncios"
        tab={tab}
        sub
        tabs={[
          { key: 'campanas', label: 'Mis campañas', badge: ads.filter((a) => a.status === 'active').length || undefined, href: '/panel/anuncios?tab=campanas' },
          { key: 'nueva', label: '+ Nueva campaña', href: '/panel/anuncios?tab=nueva' },
          { key: 'clientes', label: 'Clientes', badge: leads.length || undefined, href: '/panel/anuncios?tab=clientes' },
        ]}
      />
      {tab === 'nueva' && (
        <Sec title="Nueva campaña" last><NextStep title="Planifica tu anuncio" hint="Escoge la ubicación, revisa las fechas y comprueba el precio antes de enviar." actions={ads.length?[['Mis campañas','/panel/anuncios?tab=campanas']]:[]} steps={['Usa una foto clara con el producto en el centro.','Explica la oferta en una línea y comprueba el destino.','Revisa el estado de la campaña desde tu panel.']} />
          {canTryAds && <p className="sub"><Link className="btn-s ghost" href="/constructor-anuncios">Probar calendario y vistas de anuncios</Link> Sin reservar ni pagar.</p>}
          <AdBuilder listings={listings.map((l) => ({ id: l.id, name: l.name, photo: photos[l.id] || null }))} prices={prices} off={offNow} stripe={hasStripe()} action={createCampaign} />
        </Sec>
      )}
      {tab === 'campanas' && (
        <Sec title="Tus campañas" last>
          {ads.length === 0 ? (
            <Empty cta={{ href: '/panel/anuncios?tab=nueva', label: 'Crear campaña' }}>Sin campañas todavía.</Empty>
          ) : (
            <SmartList className="dlist">
              {ads.map((a) => {
                const f = fmt(a.format || (a.placement === 'search' ? 'search' : 'home'));
                const m = modelOf(a.model);
                const used = spentOf(a);
                const pct = a.budget ? Math.min(100, Math.round((used / a.budget) * 100)) : 0;
                return (
                  <div key={a.id} className="drow ab-camp">
                    <AdMock format={f.key as FormatKey} small headline={a.headline} image={f.key === 'bar' ? null : a.image_url || photos[a.listing_id]} name={name(a.listing_id)} cta={a.cta || 'visit'} />
                    <div className="ab-camp-body">
                      <div>
                        <b>{a.headline}</b> <Chip status={a.status} />
                      </div>
                      <div className="sub">
                        {name(a.listing_id)} · {f.name} · {m.name}
                        {a.rate ? ` (${money(a.rate)} ${m.unit})` : ''}
                        {a.ends ? ` · hasta ${fdate(a.ends)}` : ` · ${a.days} días`}
                      </div>
                      <div className="ab-nums">
                        <span><b>{a.views.toLocaleString('es-PR')}</b> vistas</span>
                        <span><b>{a.clicks}</b> clics</span>
                        <span><b>{a.wa_clicks || 0}</b> WhatsApp</span>
                        <span><b>{a.leads || 0}</b> clientes</span>
                      </div>
                      {a.model && a.model !== 'day' && (
                        <>
                          <div className="ab-bar" aria-label={`${pct}% del presupuesto usado`}><i style={{ width: `${pct}%` }} /></div>
                          <span className="sub">{money(Math.round(used * 100) / 100)} de {money(a.budget)} usado</span>
                        </>
                      )}
                      {(a.status === 'active' || a.status === 'pending') && (
                        <div>
                          <ActBtn action={campaignOwnerAction} fields={{ id: a.id, action: 'end' }} label="Terminar" kind="ghost" />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </SmartList>
          )}
        </Sec>
      )}
      {tab === 'clientes' && (
        <Sec title="Clientes que dejaron sus datos" last>
          {!ready ? (
            <Empty>Esta parte se enciende cuando Pichea active los anuncios nuevos.</Empty>
          ) : leads.length === 0 ? (
            <Empty cta={{ href: '/panel/anuncios?tab=nueva', label: 'Crear campaña por clientes' }}>Todavía no te llegan clientes. Crea una campaña con el botón “Pedir información” o paga por clientes.</Empty>
          ) : (
            <SmartList className="dlist">
              {leads.map((ld) => (
                <div key={ld.id} className="drow">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <b>{ld.name}</b> · <a href={`tel:${ld.phone}`}>{ld.phone}</a>
                    {ld.email ? <> · <a href={`mailto:${ld.email}`}>{ld.email}</a></> : null}
                    <div className="sub">
                      {fdate(ld.created_at)} · {name(ld.listing_id)} · “{headlineOf(ld.campaign_id)}”
                    </div>
                    {ld.message && <div className="sub">{ld.message}</div>}
                  </div>
                  <Link className="cta" style={{ height: 36, padding: '0 12px' }} href={`https://wa.me/${ld.phone.length === 10 ? `1${ld.phone}` : ld.phone}`}>
                    WhatsApp
                  </Link>
                </div>
              ))}
            </SmartList>
          )}
        </Sec>
      )}
    </PanelShell>
  );
}
