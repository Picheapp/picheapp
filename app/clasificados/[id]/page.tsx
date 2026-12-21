import { notFound } from 'next/navigation';
import TopBar from '@/components/TopBar';
import CatIcon from '@/components/CatIcon';
import { Chip } from '@/components/Dash';
import { db, fdate, getSession, money } from '@/lib/auth';
import { ccat } from '@/lib/market';
import { classifiedFactsText } from '@/lib/classified-filters';
import AutoAskingPrice from '../AutoAskingPrice';
import { classifiedAutoBenchmark } from '../auto-price-bench';
import { startConversation } from '@/app/actions/more';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = db();
  const { data } = c ? await c.from('classifieds').select('title').eq('id', id).maybeSingle() : { data: null };
  return { title: data ? `${data.title} — Clasificados Pichea` : 'Clasificados — Pichea' };
}

export default async function Clasificado({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const c = db();
  if (!c) notFound();
  const { data: it } = await c.from('classifieds').select('*').eq('id', id).maybeSingle();
  const se = await getSession();
  if (!it || (it.status !== 'approved' && it.status !== 'sold' && it.owner_id !== se?.user.id && !se?.isAdmin)) notFound();
  await c.from('classifieds').update({ views: (it.views || 0) + 1 }).eq('id', id);
  const benchmark = it.category === 'autos' && it.status === 'approved' ? await classifiedAutoBenchmark(c, [it]) : null;
  const comparison = benchmark?.(it);
  const k = ccat(it.category);
  const facts = classifiedFactsText(it);
  const tel = String(it.contact_phone || '').replace(/\D/g, '');
  const mine = se?.user.id === it.owner_id;

  return (
    <>
      <TopBar title={k.label} back="/clasificados" />
      {it.photo_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={it.photo_url} alt={it.title} style={{ width: '100%', aspectRatio: '4/3', objectFit: 'cover', display: 'block' }} />
      ) : (
        <div style={{ aspectRatio: '16/9', background: k.bg, color: k.fg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 40, fontWeight: 900 }}><CatIcon name={k.ic} size={56} /></div>
      )}
      <section className="section" style={{ paddingBottom: 28 }}>
        <div className="row between">
          <span className="price" style={{ fontSize: 26 }}>{it.price == null ? 'Consultar precio' : Number(it.price) === 0 ? 'Gratis' : money(it.price)}</span>
          {it.status !== 'approved' && <Chip status={it.status} />}
        </div>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>{it.title}</h1>
        <span className="meta">
          {it.town}{facts ? ' · ' + facts : ''} · publicado {fdate(it.created_at)} · {it.views + 1} vistas
        </span>
        {comparison && <AutoAskingPrice result={comparison} />}
        <div className="info" style={{ whiteSpace: 'pre-wrap' }}>{it.description || 'Sin descripción.'}</div>
        <div className="info" style={{ background: '#FFF4D6', color: '#8A5A00' }}>
          Consejo Pichea: conoce en un lugar público, revisa el artículo antes de pagar y nunca envíes dinero por adelantado a desconocidos.
        </div>
        {!mine && it.status === 'approved' && (
          <form action={startConversation} className="panel" style={{ gap: 8 }}>
            <input type="hidden" name="kind" value="classified" />
            <input type="hidden" name="ref" value={it.id} />
            <div className="field">
              <label htmlFor="body">Escríbele al vendedor</label>
              <input id="body" name="body" defaultValue="Hola, ¿todavía está disponible?" maxLength={1000} />
            </div>
            <button className="cta" type="submit" style={{ height: 48, fontSize: 15 }}>
              Enviar mensaje
            </button>
          </form>
        )}
        {!mine && tel && (
          <a className="cta navy" href={`tel:+${tel.length === 10 ? '1' + tel : tel}`} style={{ height: 48, fontSize: 15 }}>
            Llamar
          </a>
        )}
        {mine && (
          <a className="cta navy" href="/vender" style={{ height: 48, fontSize: 15 }}>
            Administrar en mi panel de vendedor
          </a>
        )}
      </section>
    </>
  );
}
