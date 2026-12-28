import SmartList from '@/components/panel/SmartList';
import Link from 'next/link';
import SubShell from '@/components/panel/SubShell';
import { db, requireSession } from '@/lib/auth';
import { Sec, Notice, Empty } from '@/components/Dash';
import { savePublicProfile } from '@/app/actions/community';
export const dynamic='force-dynamic';
export const metadata={title:'Mi perfil comunitario — Pichea'};
export default async function MyCommunity({searchParams}:{searchParams:Promise<{comunidad?:string}>}) {
  const {comunidad}=await searchParams;
  const se=await requireSession('/perfil/comunidad'), c=db();
  const [profile,following]=c?await Promise.all([
    c.from('community_profiles').select('id,alias,bio,enabled').eq('user_id',se.user.id).maybeSingle(),
    c.from('community_follows').select('profile_id').eq('follower_id',se.user.id).order('created_at',{ascending:false}).limit(100),
  ]):[null,null];
  const ids=(following?.data||[]).map(p=>p.profile_id);
  const targets=c&&ids.length?await c.from('community_profiles').select('id,alias,bio,user_id').eq('enabled',true).in('id',ids):null;
  const accountIds=(targets?.data||[]).map(p=>p.user_id);
  const accounts=c&&accountIds.length?await c.from('profiles').select('id').eq('banned',false).in('id',accountIds):null;
  const active=new Set((accounts?.data||[]).map(a=>a.id));
  const unavailable=!c||profile?.error||following?.error||targets?.error||accounts?.error;
  return <SubShell base="/perfil" tab="comunidad" subtitle="Tu perfil público y las personas que sigues">
    {comunidad && <Notice kind={comunidad==='actualizado'?'ok':'err'}>{comunidad==='actualizado'?'Cambios guardados.':'No se pudo guardar el cambio.'}</Notice>}
    {unavailable?<Sec last><Empty>La comunidad no está disponible por el momento.</Empty></Sec>:<>
      <Sec title="Perfil público">
        <div className="ops-legend"><Link className="btn-s" href="/comunidad">Explorar comunidad</Link><Link className="btn-s ghost" href="/recompensas">Pichea Rewards</Link></div>
        <p className="sub">Tú decides si otros pueden encontrar tu perfil, seguirte y ver tus reseñas públicas. Tus colecciones, visitas, correo, teléfono y reservas permanecen privados.</p>
        <form action={savePublicProfile} className="form panel">
          <div className="field"><label htmlFor="alias">Nombre público</label><input id="alias" name="alias" required minLength={2} maxLength={60} defaultValue={profile?.data?.alias||''} placeholder="Ej. Explorador PR"/></div>
          <div className="field"><label htmlFor="bio">Acerca de mí (opcional)</label><textarea id="bio" name="bio" rows={3} maxLength={300} defaultValue={profile?.data?.bio||''}/></div>
          <label className="row gap-8"><input type="checkbox" name="enabled" value="yes" defaultChecked={Boolean(profile?.data?.enabled)}/> Hacer público mi perfil y permitir seguidores</label>
          <button type="submit" className="cta">Guardar mi perfil</button>
        </form>
        {profile?.data?.enabled && <Link className="btn-s ghost" href={'/comunidad/'+profile.data.id}>Ver mi perfil público</Link>}
      </Sec>
      <Sec title="Personas que sigues" last>
        {!(targets?.data||[]).some(p=>active.has(p.user_id)) && <Empty>Cuando encuentres a alguien que comparte buenas reseñas, puedes seguirlo desde su perfil público.</Empty>}
        <SmartList className="dlist">{(targets?.data||[]).filter(p=>active.has(p.user_id)).map(p=><Link key={p.id} href={'/comunidad/'+p.id} className="drow"><b>{p.alias}</b><span className="sub">{p.bio}</span></Link>)}</SmartList>
      </Sec>
    </>}
  </SubShell>;
}
