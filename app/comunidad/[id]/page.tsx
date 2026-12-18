import Link from 'next/link';
import { notFound } from 'next/navigation';
import TopBar from '@/components/TopBar';
import { Sec, Stars, Empty, Notice } from '@/components/Dash';
import { db, getSession, fdate } from '@/lib/auth';
import { followProfile } from '@/app/actions/community';
export const dynamic='force-dynamic';
export const metadata={title:'Perfil de comunidad — Pichea',robots:{index:false,follow:false}};
export default async function PublicProfile({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{comunidad?:string}>}) {
  const {id}=await params,{comunidad}=await searchParams,c=db(),se=await getSession();
  if (!c) notFound();
  const {data:profile}=await c.from('community_profiles').select('id,user_id,alias,bio').eq('id',id).eq('enabled',true).maybeSingle();
  if (!profile) notFound();
  const {data:account}=await c.from('profiles').select('banned').eq('id',profile.user_id).maybeSingle();
  if (!account || account.banned) notFound();
  const [followerCount,following,reviews]=await Promise.all([
    c.from('community_follows').select('profile_id',{count:'exact',head:true}).eq('profile_id',id),
    se ? c.from('community_follows').select('profile_id').eq('follower_id',se.user.id).eq('profile_id',id).maybeSingle():Promise.resolve({data:null}),
    c.from('reviews').select('id,listing_id,rating,body,created_at,listings!inner(name,status)').eq('user_id',profile.user_id).eq('status','approved').eq('listings.status','approved').order('created_at',{ascending:false}).limit(30),
  ]);
  const elite=await c.from("elite_members").select("state").eq("profile_id",id).eq("state","approved").maybeSingle();
  const rows=reviews.data as unknown as {id:string;listing_id:string;rating:number;body:string;created_at:string;listings:{name:string}}[]|null;
  return <><TopBar title="Comunidad" back="/comunidad"/>
    <Sec>
      <div className="panel" style={{gap:16,padding:22}}>
        <div className="row gap-12"><span aria-hidden="true" style={{width:64,height:64,borderRadius:20,background:'#F52235',color:'white',display:'grid',placeItems:'center',flexShrink:0,fontSize:26,fontWeight:900}}>{profile.alias.trim().slice(0,1).toUpperCase()}</span><div style={{minWidth:0}}><h1 style={{fontSize:26,margin:0,overflowWrap:'anywhere'}}>{profile.alias}</h1>{elite.data&&<span className="ops-elite">Pichea Elite</span>}<span className="sub">{followerCount.count||0} seguidores</span></div></div>
        {profile.bio && <p style={{overflowWrap:'anywhere'}}>{profile.bio}</p>}
        {comunidad&&<Notice kind={comunidad==='actualizado'?'ok':'err'}>{comunidad==='actualizado'?'Cambios guardados.':'No se pudo completar la acción.'}</Notice>}
        {se?.user.id===profile.user_id?<Link href="/perfil/comunidad" className="btn-s ghost">Editar mi perfil</Link>:se&&!se.profile.banned?<form action={followProfile}><input type="hidden" name="profile_id" value={id}/><input type="hidden" name="operation" value={following.data?'remove':'add'}/><button type="submit" className="cta">{following.data?'Dejar de seguir':'Seguir'}</button></form>:<Link href={'/entrar?next='+encodeURIComponent('/comunidad/'+id)} className="cta">Entrar para seguir</Link>}
      </div>
    </Sec>
    <Sec title="Reseñas recientes" last>
      {!rows?.length && <Empty>No hay reseñas públicas aún.</Empty>}
      {rows?.map(r=><article key={r.id} className="panel"><Link href={'/negocio/'+encodeURIComponent(r.listing_id)+'#resenas'}><b>{r.listings.name}</b></Link><div className="row between"><Stars n={r.rating} size={15}/><span className="sub">{fdate(r.created_at)}</span></div><p style={{overflowWrap:'anywhere'}}>{r.body}</p></article>)}
    </Sec>
  </>;
}
