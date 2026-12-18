import Link from 'next/link';
import '@/components/pichea.css';
import TopBar from '@/components/TopBar';
import { createAdminClient, getUser } from '@/lib/supabase/server';
import { requestAccountDeletion } from './actions';

export const metadata = { title: 'Eliminar mi cuenta de PICHEA' };

export default async function EliminarCuenta({searchParams}:{
  searchParams: Promise<{estado?: string}>;
}) {
  const [user, {estado}] = await Promise.all([getUser(), searchParams]);
  const client = user && (estado === 'received' || estado === 'pending') ? createAdminClient() : null;
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const result = client && user ? await client.from('audit_log').select('id')
    .eq('actor', user.id).eq('action', 'privacy.request.delete').gte('created_at', since).limit(1) : null;
  const received = Boolean(result?.data?.length);
  return <>
    <TopBar title="Eliminar cuenta" back="/perfil?tab=ajustes" />
    <section className="section">
      <div className="panel" style={{ lineHeight: 1.5 }}>
        <h1>Eliminar mi cuenta de PICHEA</h1>
        <p>Puedes solicitar que se eliminen tu cuenta y tus datos asociados. Algunos registros podrían conservarse si hay una obligación legal.</p>
        {!user ? <>
          <p>Entra con la cuenta que deseas eliminar para enviar la solicitud, o usa la opción de contacto si ya no puedes entrar.</p>
          <Link href="/entrar?next=%2Feliminar-cuenta">Entrar a mi cuenta</Link>
          <p><Link href="/privacidad#eliminar-cuenta">Solicitarlo sin iniciar sesión</Link></p>
        </> : received ? <p role="status">Ya recibimos una solicitud para esta cuenta. Todavía no se ha eliminado. El equipo de PICHEA te notificará cuando complete la solicitud.</p> : <>
          {estado === 'error' && <p role="alert">No pudimos registrar la solicitud. Inténtalo de nuevo.</p>}
          {estado === 'confirm' && <p role="alert">Marca la confirmación antes de continuar.</p>}
          <form action={requestAccountDeletion} className="form">
            <label><input type="checkbox" name="confirm" value="yes" required /> Solicito eliminar mi cuenta de PICHEA y los datos asociados.</label>
            <button className="cta navy" type="submit">Enviar solicitud de eliminación</button>
          </form>
        </>}
      </div>
    </section>
  </>;
}
