import SubShell from '@/components/panel/SubShell';
import { Sec } from '@/components/Dash';
import SmartList from '@/components/panel/SmartList';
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
  return <SubShell base="/sistema" tab="privacidad" subtitle="Solicitudes para eliminar cuentas y revocar el acceso de Apple">
   <Sec title="Revocación de Apple en solicitudes de eliminación" last>
    <p>Esta acción no borra la cuenta ni envía confirmación al usuario. Sigue el procedimiento de eliminación de PICHEA.</p>
    {estado && copy[estado] && <p role="status">{copy[estado]}</p>}
    {error && <p role="alert">No se pudieron cargar las solicitudes.</p>}
    <SmartList className="dlist">{requests?.map((request) => <form className="drow" action={processAppleRevocation} key={String(request.id)}>
      <input type="hidden" name="requestId" value={String(request.id)} />
      <b style={{flex:1}}>Solicitud #{request.id} · {String(request.created_at).slice(0,10)}</b>
      <button className="btn-s ghost" type="submit">Revocar acceso de Apple</button>
    </form>)}</SmartList>
    {!error && !requests?.length && <p className="sub">No hay solicitudes de eliminación.</p>}
   </Sec>
  </SubShell>;
}
