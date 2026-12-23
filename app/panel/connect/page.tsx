import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db, requireSession } from '@/lib/auth';
import { connectEnabled, safeLinks, validCardId, type CardDraft } from '@/lib/connect-server';
import { makeShareLinks } from '@/lib/connect-card';
import { saveConnectCard, setConnectVisibility } from '@/app/actions/connect';
import { Sec } from '@/components/Dash';
import PanelShell from '../PanelShell';
import WalletLink from '@/components/WalletLink';
import { walletSigning } from '@/lib/digital-wallet';

export const dynamic='force-dynamic';
export const metadata={title:'Digital Business Cards — PICHEA Connect'};
type Listing={id:string;name:string;status:string};
type Account={listing_id:string;public_slug:string;max_active_cards:number;enabled:boolean};
type Card=CardDraft & {id:string;listing_id:string;is_public:boolean};
const linkStr=(links:unknown)=>safeLinks(links).map(x=>x.label+'|'+x.href).join('\n');
const editorFields=[
 ['name','Nombre','text',100],['slug','Enlace personal','text',60],['job_title','Puesto','text',100],
 ['department','Departamento','text',100],['work_email','Correo de trabajo','email',254],
 ['work_phone','Teléfono de trabajo','tel',40],['work_whatsapp','WhatsApp','tel',40],['photo_url','URL HTTPS de la foto','url',1024],
] as const;

export default async function ConnectPanel({searchParams}:{searchParams:Promise<{listing?:string;edit?:string;ok?:string;error?:string}>}){
 if(!connectEnabled()) notFound();
 const sp=await searchParams,s=await requireSession('/panel/connect'),c=db();
 const listingRes=await c?.from('listings').select('id,name,status').eq('owner_id',s.user.id).order('name').limit(100);
 const owned=(listingRes?.data??[]) as Listing[];
 const list=owned.find(x=>x.id===sp.listing)??owned[0];
 const ar=list&&c?await c.from('connect_accounts').select('listing_id,public_slug,max_active_cards,enabled').eq('listing_id',list.id).eq('activated_owner_id',s.user.id).maybeSingle():null;
 const account=(ar?.data??null) as Account|null;
 const cardsRes=account&&c?await c.from('connect_cards').select('id,listing_id,slug,name,job_title,department,work_email,work_phone,work_whatsapp,photo_url,quick_links,is_public').eq('listing_id',account.listing_id).order('created_at',{ascending:true}).limit(1000):null;
 const cards=(cardsRes?.data??[]) as Card[];
 const edit=sp.edit&&validCardId(sp.edit)?cards.find(x=>x.id===sp.edit):undefined;
 const route='/panel/connect?listing='+encodeURIComponent(list?.id??'');
 return <PanelShell se={s} tab="connect" subtitle="Digital Business Cards · Edita y comparte las tarjetas de tu negocio" empty={!owned.length}
     ok={typeof sp.ok==='string'?sp.ok.slice(0,180):null} error={typeof sp.error==='string'?sp.error.slice(0,180):null}>
  <Sec title="Booking Pro"><Link className="cta" href="/panel/agenda">Gestionar citas y servicios</Link></Sec>
  <Sec title="Escoge tu listing">
   <form method="get" action="/panel/connect" className="form panel">
     <label className="field">Negocio<select name="listing" defaultValue={list?.id}>{owned.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
     <button type="submit" className="cta">Ver tarjetas</button>
   </form>
  </Sec>
  {!account?.enabled || !list ? <Sec title="Activa PICHEA Connect" last><p>Tu listing sigue gratis. Connect es una suscripción aparte y no requiere una membresía Pro o Premium.</p><Link className="cta" href="/planes#connect">Ver planes de Connect</Link></Sec> :
   <>
   <Sec title={edit?'Editar tarjeta':'Crear tarjeta'}>
    <form action={saveConnectCard} className="form panel" key={edit?.id||list.id}>
     <input type="hidden" name="listing_id" value={list.id}/>{edit&&<input type="hidden" name="id" value={edit.id}/>}
     {editorFields.map(([field,label,type,limit])=><label className="field" key={field}>{label}<input name={field} type={type} maxLength={limit} defaultValue={edit?.[field]??''} required={field==='name'||field==='slug'} pattern={field==='slug'?'[a-z0-9]+(-[a-z0-9]+)*':undefined}/></label>)}
     <label className="field">Enlaces, uno por línea, en el formato Nombre|https://sitio.com<textarea name="links" rows={5} maxLength={8192} defaultValue={linkStr(edit?.quick_links)}/></label>
     <p className="sub">Usa solo contactos laborales autorizados. Guardar cambios en una tarjeta publicada la devuelve a borrador hasta que la publiques otra vez.</p>
     <button className="cta" type="submit">Guardar borrador</button>
     {edit&&<Link href={route}>Cancelar edición</Link>}
    </form>
   </Sec>
   <Sec title={'Tarjetas activas: '+cards.filter(x=>x.is_public).length+' / '+account.max_active_cards} last>
    {cards.length===0&&<p>Todavía no tienes tarjetas.</p>}
    {cards.map(card=>{
      const links=makeShareLinks(card.id,account.public_slug,card.slug);
      const live=card.is_public&&list.status==='approved', wallet=walletSigning();
      return <article key={card.id} className="panel form">
       <div><strong>{card.name}</strong><p className="sub">{live?'Publicada':card.is_public?'Oculta: listing sin aprobación':'Borrador'}</p></div>
       <Link href={route+'&edit='+encodeURIComponent(card.id)}>Editar tarjeta y enlaces</Link>
       {live&&<><a href={links.profile}>Ver la tarjeta</a>{wallet&&<WalletLink href={'/connect/c/'+card.id+'/digital-card.pkpass'}/>}<label className="field">Enlace para grabar en NFC<input type="url" readOnly value={links.nfc}/></label></>}
       <form action={setConnectVisibility}><input type="hidden" name="listing_id" value={list.id}/><input type="hidden" name="id" value={card.id}/><input type="hidden" name="visibility" value={card.is_public?'private':'public'}/><button className="cta" type="submit">{card.is_public?'Desactivar':'Publicar'}</button></form>
      </article>;
    })}
   </Sec>
   </>}
 </PanelShell>;
}
