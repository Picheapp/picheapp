import { NextStep } from '@/components/NextStep';
import Link from 'next/link';
import { requireSession, db } from '@/lib/auth';
import { manageableIds } from '@/lib/team';
import css from '@/components/agenda.module.css';
import PanelShell from '../PanelShell';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Booking Pro · Pichea' };
export default async function Page() {
  const session = await requireSession('/panel/agenda');
  const ids = await manageableIds(session);
  const client = db();
  if (!client) throw Error('Falta conexión a Pichea');
  const { data, error } = await client
    .from('listings')
    .select('id,name,status,owner_id,bookable')
    .in('id', ids.concat('__none__'))
    .order('name');
  if (error) throw Error('No pudimos cargar tus negocios');
  const shops = data || [];
  return (
    <PanelShell se={session} tab="reservas" title="Booking Pro" subtitle="Agenda, equipo y cobros">
    <main className={css.box + ' zp-box'}>
      <NextStep title="Prepara tu agenda" hint="Abre el negocio que quieres gestionar." steps={['Añade los servicios con precio y duración.','Asigna el equipo y revisa los horarios disponibles.','Activa las reservas y comprueba la disponibilidad en tu ficha pública.']} />
      <h2>Mis negocios</h2>
      {shops.map((l) => (
        <article key={l.id}>
          <h3>{l.name}</h3>
          {l.status !== 'approved' ? (
            <p>La ficha requiere aprobación.</p>
          ) : (
            <>
              <p>
                {l.owner_id === session.user.id
                  ? l.bookable
                    ? 'Configura el equipo y los servicios o abre tu agenda.'
                    : 'Puedes preparar la agenda y activar las reservas al guardar la configuración.'
                  : 'Usa el correo verificado que el negocio asignó a tu horario.'}
              </p>
              <Link className={css.primary} href={'/panel/agenda/' + encodeURIComponent(l.id)}>
                Abrir agenda
              </Link>
            </>
          )}
        </article>
      ))}
      {!shops.length && (
        <article>
          <p>Publica tu negocio o solicita acceso al equipo para gestionar citas.</p>
          <Link className={css.primary} href="/publicar">
            Publicar negocio
          </Link>
        </article>
      )}
      <p>
        <Link href="/panel">← Volver a mi panel</Link>
      </p>
    </main>
    </PanelShell>
  );
}
