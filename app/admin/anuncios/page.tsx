import { ActBtn, Chip, DashHero, DTabs, Empty, Notice, Sec } from '@/components/Dash';
import { BigStats } from '@/components/Charts';
import AdMock from '@/components/AdMock';
import '@/components/admock.css';
import { db, fdate, getSettings, money, requireAdmin } from '@/lib/auth';
import { adsReady } from '@/lib/ads';
import { FORMATS, MODELS, fmt, model as modelOf, offFormats, parsePrices, spentOf, type FormatKey } from '@/lib/adFormats';
import AdBuilder from '@/app/panel/anuncios/AdBuilder';
import { campaignAdminAction, createManualCampaign, saveAdPrices } from '@/app/actions/ads';
import { activateV3 } from '@/app/actions/v3';
import { ADMIN_V3_TABS } from '../estadisticas/tabs';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Anuncios — Admin Pichea' };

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
  ends: string | null;
  image_url: string | null;
  created_at: string;
  format?: string | null;
  model?: string | null;
  rate?: number | null;
  cta?: string | null;
  sub?: string | null;
  wa_clicks?: number | null;
  leads?: number | null;
  listings: { name: string; photo_url: string | null } | null;
};

export default async function AdminAnuncios({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; ver?: string; cliente?: string }> }) {
  const sp = await searchParams;
  const se = await requireAdmin('/admin/anuncios');
  const [st, ready] = await Promise.all([getSettings(), adsReady()]);
  const prices = parsePrices(st.ad_prices, st.ad_price_day);
  const off = offFormats(st.ad_off);
  const c = db();
  let ads: A[] = [];
  let paidIds = new Set<string>();
  if (c) {
    const base = 'id,listing_id,placement,headline,days,budget,status,views,clicks,ends,image_url,created_at,listings(name,photo_url)';
    const q = (cols: string) => c.from('ad_campaigns').select(cols).order('created_at', { ascending: false }).limit(300) as unknown as Promise<{ data: unknown; error: unknown }>;
    let r = await q(`${base},format,model,rate,cta,sub,wa_clicks,leads`);
    if (r.error) r = await q(base);
    ads = (r.data as A[]) || [];
    const { data: pays } = await c.from('payments').select('ref').eq('kind', 'ad').eq('status', 'paid').limit(2000);
    paidIds = new Set(((pays as { ref: string }[]) || []).map((p) => p.ref));
  }
  const clientQuery = typeof sp.cliente === 'string' ? sp.cliente.trim().slice(0, 80) : '';
  const safeQuery = clientQuery.replace(/[%_*\\]/g, '').trim();
  let clients: { id: string; name: string; photo: string | null }[] = [];
  if (c && safeQuery.length >= 2) {
    const { data: matches } = await c.from('listings').select('id,name,owner_id,photo_url')
      .not('owner_id', 'is', null).ilike('name', `%${safeQuery}%`).order('name').limit(30);
    const ids = [...new Set((matches || []).map((l) => String(l.owner_id)))];
    const { data: profiles } = ids.length ? await c.from('profiles').select('id,full_name,email').in('id', ids).eq('banned', false) : { data: [] };
    const byId = new Map((profiles || []).map((profile) => [String(profile.id), profile]));
    for (const l of matches || []) {
      const owner = byId.get(String(l.owner_id));
      if (owner) clients.push({ id: String(l.id), name: `${l.name} · ${owner.full_name || owner.email || 'Cliente'}`, photo: l.photo_url as string | null });
    }
  }
  const pending = ads.filter((a) => a.status === 'pending');
  const active = ads.filter((a) => a.status === 'active');
  const revenue = ads.filter((a) => paidIds.has(a.id)).reduce((n, a) => n + Number(a.budget), 0);
  const sum = (k: 'views' | 'clicks' | 'wa_clicks' | 'leads') => ads.reduce((n, a) => n + (Number(a[k]) || 0), 0);
  const list = sp.ver === 'todas' ? ads : sp.ver === 'activas' ? active : pending;

  const Row = ({ a }: { a: A }) => {
    const f = fmt(a.format || (a.placement === 'search' ? 'search' : 'home'));
    const m = modelOf(a.model);
    const used = spentOf(a);
    return (
      <div className="drow ab-camp">
        <AdMock format={f.key as FormatKey} small headline={a.headline} sub={a.sub || undefined} image={f.key === 'bar' ? null : a.image_url || a.listings?.photo_url} name={a.listings?.name} cta={a.cta || 'visit'} />
        <div className="ab-camp-body">
          <div>
            <b>{a.headline}</b> <Chip status={a.status} /> {paidIds.has(a.id) && <Chip status="paid" label="Pagado" />}
          </div>
          <div className="sub">
            {a.listings?.name} · {f.name} · {m.name}
            {a.rate ? ` (${money(a.rate)} ${m.unit})` : ''} · {money(a.budget)} · pedido {fdate(a.created_at)}
            {a.ends ? ` · hasta ${fdate(a.ends)}` : ''}
          </div>
          {a.sub && <div className="sub">“{a.sub}”</div>}
          <div className="ab-nums">
            <span><b>{a.views.toLocaleString('es-PR')}</b> vistas</span>
            <span><b>{a.clicks}</b> clics</span>
            <span><b>{a.wa_clicks || 0}</b> WhatsApp</span>
            <span><b>{a.leads || 0}</b> clientes</span>
            {a.model && a.model !== 'day' && <span><b>{money(Math.round(used * 100) / 100)}</b> usado</span>}
          </div>
          <div className="acts" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {a.status === 'pending' && <ActBtn action={campaignAdminAction} fields={{ id: a.id, action: 'approve' }} label={paidIds.has(a.id) ? 'Aprobar' : 'Aprobar sin cobrar'} kind="green" />}
            {a.status === 'pending' && <ActBtn action={campaignAdminAction} fields={{ id: a.id, action: 'reject' }} label="Rechazar" kind="ghost" />}
            {a.status === 'active' && <ActBtn action={campaignAdminAction} fields={{ id: a.id, action: 'end' }} label="Terminar" kind="ghost" />}
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      <DashHero title="Anuncios" subtitle={`${pending.length} por revisar · ${active.length} activos`} s={se} active="/admin" back="/admin" />
      <DTabs base="/admin" tab="anuncios" tabs={ADMIN_V3_TABS} />
      {sp.ok === 'activado' ? <Notice>Listo: anuncios nuevos activados.</Notice> : sp.ok === 'precios' ? <Notice>Precios guardados.</Notice> : sp.ok === 'borrador' ? <Notice>Campaña pendiente guardada. No se publicó ni se cobró.</Notice> : null}
      {sp.error && <Notice kind="err">{sp.error}</Notice>}
      {!ready && (
        <Sec>
          <div className="panel">
            <h3>Activa los anuncios nuevos</h3>
            <p className="sub">Añade a la base de datos los formatos, el cobro por vistas, clics, WhatsApp y clientes, y la lista de clientes. También crea lo de estadísticas, Pichea TV, noticias y ofertas si falta. No borra ni cambia nada de lo que ya existe. Hasta entonces solo se venden el inicio y la búsqueda por día, como antes.</p>
            <form action={activateV3}>
              <input type="hidden" name="back" value="/admin/anuncios" />
              <button className="cta" type="submit" style={{ height: 46, fontSize: 15 }}>
                Activar
              </button>
            </form>
          </div>
        </Sec>
      )}
      <Sec>
        <BigStats
          items={[
            { label: 'Activos ahora', value: active.length },
            { label: 'Ventas de anuncios', value: money(revenue), good: true },
            { label: 'Vistas', value: sum('views').toLocaleString('es-PR'), hint: `${sum('clicks').toLocaleString('es-PR')} clics` },
            { label: 'WhatsApp y clientes', value: `${sum('wa_clicks')} · ${sum('leads')}` },
          ]}
        />
      </Sec>
      <Sec title="Preparar una promoción para un cliente">
        <form action="/admin/anuncios" method="get" className="ab-client-search">
          <div className="field">
            <label htmlFor="cliente">Nombre del negocio</label>
            <input id="cliente" name="cliente" defaultValue={clientQuery} minLength={2} maxLength={80} required placeholder="Busca un negocio con dueño asignado" />
          </div>
          <button className="cta" type="submit">Buscar cliente</button>
        </form>
        {clients.length ? (
          <AdBuilder key={safeQuery} listings={clients} prices={prices}
            off={[...new Set([...off, ...(ready ? [] : ['hero', 'full', 'page', 'bar', 'listing'])])]}
            legacy={!ready} stripe={false} mode="manual" action={createManualCampaign} />
        ) : <p className="sub">{clientQuery ? 'No se encontraron negocios con un cliente habilitado.' : 'Escoge el cliente antes de editar el anuncio. Guardarlo no activa ni cobra la promoción.'}</p>}
      </Sec>
      <Sec title="Formatos y precios" right={<span className="sub">Lo que ven los negocios al crear su campaña</span>}>
        <form action={saveAdPrices} className="panel ab-wrap">
          <table className="ab-price-table">
            <thead>
              <tr>
                <th>Formato</th>
                <th>A la venta</th>
                {MODELS.map((m) => (
                  <th key={m.key}>
                    {m.name}
                    <br />
                    <small className="sub">{m.unit}</small>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {FORMATS.map((f) => (
                <tr key={f.key}>
                  <td>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center', minWidth: 220 }}>
                      <AdMock format={f.key} small />
                      <div>
                        <b>{f.name}</b>
                        <div className="sub" style={{ fontSize: 12 }}>{f.where}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <input type="checkbox" name={`on_${f.key}`} defaultChecked={!off.has(f.key)} aria-label={`${f.name} a la venta`} style={{ width: 20, height: 20 }} />
                  </td>
                  {MODELS.map((m) => (
                    <td key={m.key}>
                      <input name={`p_${f.key}_${m.key}`} inputMode="decimal" defaultValue={prices[f.key][m.key]} aria-label={`${f.name}, ${m.name}`} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <button className="cta" type="submit" style={{ marginTop: 12 }}>
            Guardar precios
          </button>
        </form>
      </Sec>
      <Sec
        title="Campañas"
        last
        right={
          <span className="sub">
            <a href="/admin/anuncios">Por revisar ({pending.length})</a> · <a href="/admin/anuncios?ver=activas">Activas ({active.length})</a> · <a href="/admin/anuncios?ver=todas">Todas</a>
          </span>
        }
      >
        {list.length === 0 ? <Empty>No hay campañas aquí.</Empty> : <div className="dlist">{list.map((a) => <Row key={a.id} a={a} />)}</div>}
      </Sec>
    </>
  );
}
