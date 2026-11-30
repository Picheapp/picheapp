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
        {e.description && <div className="info" style={{ whiteSpace: 'pre-wrap' }}>{e.description}</div>}
        <div className="panel">
          <div className="row between">
            <span className="price" style={{ fontSize: 22 }}>{paid ? money(e.price) : 'Gratis'}</span>
            {left !== null && <span className="sub">{left > 0 ? `Quedan ${left}` : 'Agotado'}</span>}
          </div>
          {se ? (
            (left === null || left > 0) &&
            e.status === 'approved' && (
              <form action={buyTicket} className="row gap-8">
                <input type="hidden" name="event_id" value={id} />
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
          <p className="sub">Recibes un código QR en Pichea. Muéstralo en la entrada.</p>
        </div>
      </section>
    </>
  );
}
