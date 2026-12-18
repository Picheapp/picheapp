import Link from 'next/link';
import { processAppleRevocation } from '@/app/actions/appleDeletion';
import { db, requireSys } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const copy: Record<string,string> = {
  error:'No se pudo preparar la revocación.',
  pendiente:'Apple no confirmó la revocación. Vuelve a intentarlo; queda pendiente por separado.',
  revocado:'Apple confirmó la revocación. Continúa con la eliminación de los datos de Pichea.',
  'sin-token':'No hay una credencial de Apple registrada. Verifica el caso y continúa el proceso de eliminación.',
};

export default async function PrivacidadOperaciones({searchParams}:{searchParams:Promise<{estado?:string}>}) {
  await requireSys();
  const { estado } = await searchParams;
  const c = db();
  const { data: requests,error } = c ? await c.from('audit_log').select('id,created_at')
    .eq('action','privacy.request.delete').order('created_at',{ascending:false}).limit(50) : {data:null,error:true};
  return <main className="section">
    <Link href="/sistema">Volver a Sistema</Link>
    <h1>Revocación de Apple en solicitudes de eliminación</h1>
    <p>Esta acción no borra la cuenta ni envía confirmación al usuario. Sigue el procedimiento de eliminación de PICHEA.</p>
    {estado && copy[estado] && <p role="status">{copy[estado]}</p>}
    {error && <p role="alert">No se pudieron cargar las solicitudes.</p>}
    {requests?.map((request) => <form action={processAppleRevocation} key={String(request.id)}>
      <input type="hidden" name="requestId" value={String(request.id)} />
      <span>Solicitud #{request.id} · {String(request.created_at).slice(0,10)}</span>
      <button type="submit">Revocar acceso de Apple</button>
    </form>)}
  </main>;
}
