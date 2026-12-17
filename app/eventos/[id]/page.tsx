import { merchantDestination } from '@/lib/stripe';
import { notFound } from 'next/navigation';
import TopBar from '@/components/TopBar';
import { Notice } from '@/components/Dash';
import { db, ftime, getSession, money } from '@/lib/auth';
import { hasStripe } from '@/lib/stripe';
import { buyTicket } from '@/app/actions/more';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = db();
  const { data } = c && /^[0-9a-f-]{36}$/.test(id) ? await c.from('events').select('title').eq('id', id).maybeSingle() : { data: null };
  return { title: data ? `${data.title} — Eventos Pichea` : 'Eventos — Pichea' };
}

export default async function Evento({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const { error } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const c = db();
  if (!c) notFound();
  const { data: e } = await c.from('events').select('*').eq('id', id).maybeSingle();
  const se = await getSession();
  if (!e || (e.status !== 'approved' && e.owner_id !== se?.user.id && !se?.isAdmin)) notFound();
  let left: number | null = null;
  if (e.capacity) {
    const { data: t } = await c.from('tickets').select('qty').eq('event_id', id).neq('status', 'cancelled');
    left = e.capacity - ((t as { qty: number }[]) || []).reduce((a, b) => a + b.qty, 0);
  }
  const { data: tys } = await c.from('ticket_types').select('id,name,price,capacity').eq('event_id', id).order('sort');
  const types = (tys as { id: string; name: string; price: number; capacity: number | null }[]) || [];
  const soldBy: Record<string, number> = {};
  if (types.length) {
    const { data: tk } = await c.from('tickets').select('qty,ticket_type_id').eq('event_id', id).neq('status', 'cancelled');
    for (const x of (tk as { qty: number; ticket_type_id: string | null }[]) || []) if (x.ticket_type_id) soldBy[x.ticket_type_id] = (soldBy[x.ticket_type_id] || 0) + x.qty;
  }
  const { data: more } = e.series_id ? await c.from('events').select('id,starts_at').eq('series_id', e.series_id).eq('status', 'approved').gte('starts_at', new Date().toISOString()).neq('id', id).order('starts_at').limit(6) : { data: null };
  const place = [e.venue,e.town,'Puerto Rico'].filter(Boolean).join(', ');
  const start = new Date(e.starts_at).toISOString().replace(/[-:]/g,'').split('.')[0] + 'Z';
  const calendar = new URLSearchParams({ action:'TEMPLATE', text:e.title, location:place, dates:start+'/'+start });
  const external = typeof e.ticket_url === 'string' && e.ticket_url.startsWith('https://') && URL.canParse(e.ticket_url) ? e.ticket_url : '';
  const paid = Number(e.price) > 0;

  return (
    <>
      <TopBar title="Evento" back="/eventos" />
      {e.photo_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={e.photo_url} alt={e.title} style={{ width: '100%', aspectRatio: '16/9', objectFit: 'cover', display: 'block' }} />
      ) : (
        <div style={{ aspectRatio: '16/9', background: '#F1E8FD', color: '#6B21A8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 40, fontWeight: 900 }}>TIX</div>
      )}
      {error === 'agotado' && <Notice kind="err">No quedan suficientes boletos.</Notice>}
      {e.status !== 'approved' && <Notice kind="err">Este evento está en revisión y todavía no es público.</Notice>}
      <section className="section" style={{ paddingBottom: 28 }}>
        <span style={{ color: '#F52235', fontWeight: 800, fontSize: 14, textTransform: 'capitalize' }}>{ftime(e.starts_at)}</span>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>{e.title}</h1>
        <span className="meta">
          {e.venue}
          {e.town ? ` · ${e.town}` : ''}
        </span>
        <div className="row gap-8" style={{flexWrap:'wrap'}}>
          {(e.venue || e.town) && <a className="btn-s ghost" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(place)} target="_blank" rel="noopener noreferrer">Ver en el mapa</a>}
          <a className="btn-s ghost" href={'https://calendar.google.com/calendar/render?'+calendar} target="_blank" rel="noopener noreferrer">Añadir a Google Calendar</a>
        </div>
        {e.description && <div className="info" style={{ whiteSpace: 'pre-wrap' }}>{e.description}</div>}
        <div className="panel">
          <div className="row between">
            <span className="price" style={{ fontSize: 22 }}>{paid ? `${types.length > 1 ? 'Desde ' : ''}${money(e.price)}` : 'Gratis'}</span>
            {left !== null && <span className="sub">{left > 0 ? `Quedan ${left}` : 'Agotado'}</span>}
          </div>
          {external ? <a className="cta" target="_blank" rel="noopener noreferrer" href={external}>Boletos en {new URL(external).hostname} ↗</a> : se ? (
            (left === null || left > 0) &&
            e.status === 'approved' && (
              <form action={buyTicket} className="row gap-8">
                <input type="hidden" name="event_id" value={id} />
                {types.length > 0 && (
                  <div className="field" style={{ flex: 1 }}>
                    <select name="ticket_type" aria-label="Tipo de boleto" required>
                      {types.map((t) => {
                        const out = t.capacity !== null && (soldBy[t.id] || 0) >= t.capacity;
                        return (
                          <option key={t.id} value={t.id} disabled={out}>
                            {t.name} · {Number(t.price) > 0 ? money(t.price) : 'Gratis'}
                            {out ? ' (agotado)' : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}
                <div className="field" style={{ width: 90 }}>
                  <input name="qty" type="number" min={1} max={10} defaultValue={1} aria-label="Cantidad" />
                </div>
                <button className="cta" type="submit" style={{ height: 52, fontSize: 15 }}>
                  {paid ? (hasStripe() ? 'Comprar boletos' : 'Reservar (pago en la entrada)') : 'Reservar gratis'}
                </button>
              </form>
            )
          ) : (
            <a href={`/entrar?next=/eventos/${id}`} className="cta" style={{ height: 50, fontSize: 15 }}>
              Entrar para conseguir boletos
            </a>
          )}
          {!external && merchantDestination(e.owner_id) && <p className="sub">Los boletos de pago incluyen un cargo adicional de servicio del 10 % sobre el subtotal. Verás el desglose antes de pagar.</p>}
          {!external && <p className="sub">Recibes un código QR en Pichea. Muéstralo en la entrada.</p>}
          {more && more.length > 0 && (
            <div className="row gap-8" style={{ flexWrap: 'wrap' }}>
              <span className="sub">Otras fechas:</span>
              {(more as { id: string; starts_at: string }[]).map((m) => (
                <a key={m.id} href={`/eventos/${m.id}`} className="pill-btn" style={{ display: 'inline-flex', alignItems: 'center', textTransform: 'capitalize' }}>
                  {ftime(m.starts_at)}
                </a>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
