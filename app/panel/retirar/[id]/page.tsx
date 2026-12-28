import SubShell from '@/components/panel/SubShell';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db, requireSession } from '@/lib/auth';
import { withdrawPublicListing } from '@/app/actions/listing-visibility';
import { listingTakedownAllowed, listingTakedownResultUrl } from '@/lib/listing-takedown';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Retirar ficha pública — Pichea', robots: { index: false, follow: false } };

export default async function ConfirmWithdrawal({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ origen?: string }>;
}) {
  const { id } = await params;
  const { origen } = await searchParams;
  const se = await requireSession('/panel?tab=negocios');
  const c = db();
  if (!c || !id || id.length > 100) notFound();
  const { data: listing } = await c.from('listings').select('name,owner_id,status').eq('id', id).maybeSingle();
  if (!listing || !listingTakedownAllowed(listing, { userId: se.user.id, isAdmin: se.isAdmin })) notFound();
  const back = listingTakedownResultUrl(origen, se.isAdmin);
  const withdrawal = withdrawPublicListing.bind(null, id, origen);

  return <SubShell base="/panel" tab="negocios" title="Retirar ficha pública" subtitle="Tus reservas, facturas y fotos se quedan guardadas" back={back}>
    <section className="section" aria-labelledby="withdraw-business-name">
      <div className="panel" style={{ maxWidth: 660 }}>
        <h2 id="withdraw-business-name" style={{ margin: 0 }}>{listing.name}</h2>
        <p>La ficha dejará de aparecer en el directorio público de Pichea. No se borran tus reservas, pedidos, facturas ni fotos.</p>
        <p>Para volver a publicar la ficha, Administración deberá aprobarla de nuevo. Retirarla no cancela reservas, ofertas, anuncios, planes ni cobros existentes.</p>
        <form action={withdrawal} className="form">
          <label className="chk" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <input type="checkbox" name="confirmar" value="retirar" required /> Sí, quiero retirar esta ficha pública.
          </label>
          <div className="row gap-8" style={{ flexWrap: 'wrap' }}>
            <Link href={back} className="btn-s ghost">Conservar ficha</Link>
            <button type="submit" className="btn-s red">Confirmar retiro</button>
          </div>
        </form>
      </div>
    </section>
  </SubShell>;
}
