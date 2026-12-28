import { notFound } from 'next/navigation';
import TopBar from '@/components/TopBar';
import { Notice } from '@/components/Dash';
import { db, ftime, getSession, money } from '@/lib/auth';
import { hasStripe } from '@/lib/stripe';
import { buyTicket } from '@/app/actions/more';
import { pageMeta } from '@/lib/seo';
import JsonLd from '@/components/JsonLd';
import { publicUrl } from '@/lib/public-sections';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = db();
  const { data } = c && /^[0-9a-f-]{36}$/.test(id) ? await c.from('events').select('title,description,photo_url,starts_at').eq('id', id).maybeSingle() : { data: null };
  if (!data) return { title: 'Eventos — Pichea' };
  return pageMeta({
    title: `${data.title} — Eventos Pichea`,
    description: data.description || `${data.title} en Puerto Rico`,
    path: `/eventos/${encodeURIComponent(id)}`,
    image: data.photo_url,
    imageAlt: data.title,
  });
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
  const paid = Number(e.price) > 0;

  return (
    <>
      <TopBar title={e.title} back="/eventos" />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Event',
          name: e.title,
          description: e.description || undefined,
          startDate: e.starts_at,
          url: publicUrl(`/eventos/${encodeURIComponent(id)}`),
          image: e.photo_url || undefined,
          eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
          location: { '@type': 'Place', name: e.venue || e.town || 'Puerto Rico', address: { '@type': 'PostalAddress', addressLocality: e.town || undefined, addressRegion: 'PR', addressCountry: 'US' } },
          offers: { '@type': 'Offer', price: Number(e.price) || 0, priceCurrency: 'USD', availability: left === 0 ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock', url: publicUrl(`/eventos/${encodeURIComponent(id)}`) },
        }}
      />
      {e.photo_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={e.photo_url} alt={e.title} style={{ width: '100%', aspectRatio: '16/9', objectFit: 'cover', display: 'block' }} />
      ) : (
        <div style={{ aspectRatio: '16/9', background: '#F1E8FD', color: '#6B21A8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 40, fontWeight: 900 }}>TIX</div>
      )}
      {error === 'agotado' && <Notice kind="err">No quedan suficientes boletos.</Notice>}
      {error === 'cantidad' && <Notice kind="err">Selecciona entre 1 y 10 boletos.</Notice>}
      {error === 'precio' && <Notice kind="err">Cambió el precio. Verifica el nuevo precio antes de intentar otra vez.</Notice>}
      {error === 'reserva' && <Notice kind="err">No se pudo reservar el boleto. Verifica la fecha y el tipo de boleto antes de intentar otra vez.</Notice>}
      {e.status !== 'approved' && <Notice kind="err">{e.status === 'cancelled' ? 'Esta fecha fue cancelada.' : 'Esta fecha aún no está publicada.'}</Notice>}
      <section className="section" style={{ paddingBottom: 28 }}>
        <span style={{ color: '#F52235', fontWeight: 800, fontSize: 14, textTransform: 'capitalize' }}>{ftime(e.starts_at)}</span>
        <p style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>{e.title}</p>
        <span className="meta">
          {e.venue}
          {e.town ? ` · ${e.town}` : ''}
        </span>
        {e.description && <div className="info" style={{ whiteSpace: 'pre-wrap' }}>{e.description}</div>}
        <div className="panel">
          <div className="row between">
            <span className="price" style={{ fontSize: 22 }}>{paid ? `${types.length > 1 ? 'Desde ' : ''}${money(e.price)}` : 'Gratis'}</span>
            {left !== null && <span className="sub">{left > 0 ? `Quedan ${left}` : 'Agotado'}</span>}
          </div>
          {se ? (
            (left === null || left > 0) &&
            e.status === 'approved' && (
              <form action={buyTicket} className="row gap-8">
                <input type="hidden" name="event_id" value={id} />
                {types.length === 0 && <input type="hidden" name="quoted_price" value={String(Number(e.price))} />}
                {types.length > 0 && (
                  <div className="field" style={{ flex: 1 }}>
                    <select name="ticket_type" aria-label="Tipo de boleto" required>
                      {types.map((t) => {
                        const out = t.capacity !== null && (soldBy[t.id] || 0) >= t.capacity;
                        return (
                          <option key={t.id} value={`${t.id}:${Number(t.price)}`} disabled={out}>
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
                  {types.some((t) => Number(t.price) > 0) && types.some((t) => Number(t.price) === 0) ? 'Obtener boletos' : paid ? (hasStripe() ? 'Comprar boletos' : 'Reservar (pago en la entrada)') : 'Reservar gratis'}
                </button>
              </form>
            )
          ) : (
            <a href={`/entrar?next=/eventos/${id}`} className="cta" style={{ height: 50, fontSize: 15 }}>
              Entrar para conseguir boletos
            </a>
          )}
          <p className="sub">Recibes un código QR en Pichea. Muéstralo en la entrada.</p>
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
