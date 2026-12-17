import Link from 'next/link';
import { notFound } from 'next/navigation';
import TopBar from '@/components/TopBar';
import { Notice } from '@/components/Dash';
import { getListing } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { WHATSAPP_NUMBER } from '@/lib/config';
import { submitClaim } from '@/app/actions/more';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Reclamar negocio — Pichea' };

export default async function Reclamar({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string }> }) {
  const { id } = await params;
  const { ok } = await searchParams;
  const l = await getListing(id);
  if (!l) notFound();
  const se = await getSession();
  const wa = encodeURIComponent(`Hola Pichea, soy el dueño de ${l.name} y quiero reclamar mi perfil.`);

  return (
    <>
      <TopBar title="Reclamar negocio" back={`/negocio/${id}`} />
      {ok && <Notice>¡Recibido! Verificamos tu reclamo (normalmente en 24–48 horas) y te avisamos en la app.</Notice>}
      <section className="section" style={{ paddingBottom: 28 }}>
        <div className="panel">
          <h3>{l.name}</h3>
          <p>
            {l.type} · {l.town}
          </p>
          <p>Reclamar es gratis. Después de la aprobación puedes elegir una membresía en <Link href="/planes">Planes</Link>.</p>
          <p>Al aprobarlo podrás editar la información, subir fotos y video, recibir mensajes, reservas y reseñas, y ver tus estadísticas.</p>
        </div>
        {l.claimed ? (
          <div className="panel">
            <p>Este negocio ya fue reclamado. Si eres el dueño y no lo administras tú, escríbenos.</p>
          </div>
        ) : !se ? (
          <div className="panel">
            <p>Primero entra o crea tu cuenta gratis.</p>
            <Link href={`/entrar?next=/reclamar/${id}`} className="cta" style={{ height: 48, fontSize: 15 }}>
              Entrar para reclamar
            </Link>
          </div>
        ) : (
          !ok && (
            <form action={submitClaim} className="form panel">
              <input type="hidden" name="listing_id" value={id} />
              <div className="field">
                <label htmlFor="name">Tu nombre</label>
                <input id="name" name="name" defaultValue={se.name} required maxLength={80} />
              </div>
              <div className="field">
                <label htmlFor="phone">Teléfono del negocio</label>
                <input id="phone" name="phone" type="tel" required maxLength={30} placeholder="787-000-0000" />
              </div>
              <div className="field">
                <label htmlFor="proof">¿Cómo verificamos que es tuyo?</label>
                <textarea id="proof" name="proof" rows={3} maxLength={800} placeholder="Ej: soy el dueño, el teléfono aparece en Google, página de Facebook, permiso de uso…" />
              </div>
              <button className="cta" type="submit" style={{ height: 50, fontSize: 15 }}>
                Enviar reclamo
              </button>
            </form>
          )
        )}
        <a className="cta navy" style={{ height: 46, fontSize: 14 }} href={`https://wa.me/${WHATSAPP_NUMBER}?text=${wa}`} target="_blank" rel="noopener">
          Prefiero hacerlo por WhatsApp
        </a>
      </section>
    </>
  );
}
