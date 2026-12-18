import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/auth';
import { submitAdLead } from '@/app/actions/ads';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Pide información — Pichea', robots: { index: false } };

type Row = { id: string; listing_id: string; headline: string; image_url: string | null; sub?: string | null; status: string; listings: { name: string; photo_url: string | null; town: string | null } | null };

/** Página de un anuncio "Pedir información": la persona deja nombre y teléfono y le llegan al negocio. */
export default async function AnuncioLead({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const c = db();
  if (!c) notFound();
  const q = (cols: string) => c.from('ad_campaigns').select(cols).eq('id', id).maybeSingle() as unknown as Promise<{ data: unknown; error: unknown }>;
  let r = await q('id,listing_id,headline,image_url,sub,status,listings(name,photo_url,town)');
  if (r.error) r = await q('id,listing_id,headline,image_url,status,listings(name,photo_url,town)');
  const ad = r.data as Row | null;
  if (!ad) notFound();
  const img = ad.image_url || ad.listings?.photo_url;
  const name = ad.listings?.name || 'el negocio';
  return (
    <div className="page" style={{ maxWidth: 560, margin: '0 auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="ad-full-card" style={{ aspectRatio: '16 / 10', width: '100%', ...(img ? { backgroundImage: `url(${img})` } : { background: 'linear-gradient(135deg,#F52235,#7a0a12)' }) }}>
        <span className="k">Patrocinado · {name}</span>
        <span className="t">{ad.headline}</span>
        {ad.sub && <span className="s">{ad.sub}</span>}
      </div>
      {sp.ok ? (
        <div className="panel" style={{ textAlign: 'center' }}>
          <h2 style={{ margin: 0 }}>¡Listo!</h2>
          <p className="sub">Le enviamos tus datos a {name}. Te van a contactar pronto.</p>
          <Link className="cta" href={`/negocio/${ad.listing_id}`}>
            Ver {name}
          </Link>
        </div>
      ) : ad.status !== 'active' ? (
        <div className="panel">
          <p className="sub">Esta promoción ya terminó.</p>
          <Link className="cta" href={`/negocio/${ad.listing_id}`}>
            Ver {name}
          </Link>
        </div>
      ) : (
        <form action={submitAdLead} className="form panel">
          <h2 style={{ margin: 0, fontSize: 20 }}>Pide información</h2>
          <p className="sub" style={{ marginTop: -6 }}>Deja tus datos y {name} te contacta.</p>
          {sp.error && <div className="wz-err" role="alert">Escribe tu nombre y un teléfono válido.</div>}
          <input type="hidden" name="id" value={ad.id} />
          <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: 'absolute', left: -9999, width: 1, height: 1 }} />
          <div className="field">
            <label htmlFor="name">Nombre</label>
            <input id="name" name="name" required maxLength={80} autoComplete="name" />
          </div>
          <div className="field">
            <label htmlFor="phone">Teléfono o WhatsApp</label>
            <input id="phone" name="phone" required inputMode="tel" maxLength={30} autoComplete="tel" placeholder="787 555 1234" />
          </div>
          <div className="field">
            <label htmlFor="email">Email (opcional)</label>
            <input id="email" name="email" type="email" maxLength={120} autoComplete="email" />
          </div>
          <div className="field">
            <label htmlFor="message">Mensaje (opcional)</label>
            <textarea id="message" name="message" rows={3} maxLength={500} />
          </div>
          <button className="cta grad" type="submit" style={{ height: 50 }}>
            Enviar mis datos
          </button>
          <p className="sub" style={{ fontSize: 12 }}>Tus datos van solo a {name}, para que te contacten sobre esta promoción.</p>
        </form>
      )}
    </div>
  );
}
