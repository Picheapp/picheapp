import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db, requireSession } from '@/lib/auth';
import { connectEnabled, validCardId, type CardDraft } from '@/lib/connect-server';
import { makeShareLinks } from '@/lib/connect-card';
import { saveConnectBooking, saveConnectBrand, saveConnectPage, setAppointment, setConnectVisibility } from '@/app/actions/connect';
import { Sec } from '@/components/Dash';
import PanelShell from '../PanelShell';
import CardBrandEditor from '@/components/CardBrandEditor';
import { brandUrl, readBrand } from '@/lib/connect-brand-server';
import { picheaBooking, readBooking } from '@/lib/connect-booking';
import CardEditor from '@/components/connect/CardEditor';
import BookingFields from '@/components/connect/BookingFields';
import { profileImage, readProfile } from '@/lib/connect-profile-server';
import { emptyProfile } from '@/lib/connect-profile';
import { googleWallet } from '@/lib/google-wallet';
import WalletLink from '@/components/WalletLink';
import { walletSigning } from '@/lib/digital-wallet';

export const dynamic='force-dynamic';
export const metadata={title:'Digital Business Cards — PICHEA Connect'};
type Listing={id:string;name:string;status:string};
type Account={listing_id:string;public_slug:string;max_active_cards:number;enabled:boolean};
type Card=CardDraft & {id:string;listing_id:string;is_public:boolean};
type Appointment={id:string;name:string;phone:string;note:string|null;starts_at:string;status:string};
type Stat={card_id:string;item:string;hits:number};
const when=new Intl.DateTimeFormat('es-PR',{weekday:'long',day:'numeric',month:'long',hour:'numeric',minute:'2-digit',timeZone:'America/Puerto_Rico'});
const itemName:Record<string,string>={phone:'Llamar',chat:'WhatsApp',mail:'Email',share:'Compartir',booking:'Citas',contact:'Guardar contacto'};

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
 const [brand,booking,pichea]=account?.enabled?await Promise.all([readBrand(account.listing_id),readBooking(account.listing_id),picheaBooking(account.listing_id).catch(()=>null)]):[null,null,null];
 const shown=cards.find(x=>x.is_public&&list?.status==='approved');
 const edit=sp.edit&&validCardId(sp.edit)?cards.find(x=>x.id===sp.edit):undefined;
 const since=new Date(Date.now()-30*86_400_000).toISOString().slice(0,10);
 const [apptRes,statRes,profile]=account?.enabled&&c?await Promise.all([
  c.from('connect_appointments').select('id,name,phone,note,starts_at,status').eq('listing_id',account.listing_id).neq('status','cancelled').gte('starts_at',new Date(Date.now()-86_400_000).toISOString()).order('starts_at').limit(200),
  cards.length?c.from('connect_stats').select('card_id,item,hits').in('card_id',cards.map(x=>x.id)).gte('day',since).limit(5000):null,
  edit?readProfile(edit):null,
 ]):[null,null,null];
 const appointments=(apptRes?.data??[]) as Appointment[], stats=(statRes?.data??[]) as Stat[];
 const mark=brand?.allowed?brand:null, color=mark?.color??'#13264b';
 const button=booking?.enabled?{es:booking.label_es,en:booking.label_en,href:booking.mode==='link'?booking.href:booking.mode==='pichea'?pichea:null,schedule:booking.mode==='calendar'?booking:null}:null;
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
   {appointments.length>0&&<Sec title="Citas pedidas"><div id="citas" className="form">{appointments.map(a=><article key={a.id} className="panel form">
     <div><strong>{when.format(new Date(a.starts_at))}</strong><p>{a.name}, <a href={'tel:'+a.phone}>{a.phone.replace(/^\+1(\d{3})(\d{3})(\d{4})$/,'$1-$2-$3')}</a></p>{a.note&&<p className="sub">{a.note}</p>}<p className="sub">{a.status==='confirmed'?'Confirmada':'Por confirmar'}</p></div>
     <a href={'https://wa.me/'+a.phone.replace(/\D/g,'')+'?text='+encodeURIComponent('Hola, '+a.name+'. Te escribo de '+list.name+' sobre tu cita: '+when.format(new Date(a.starts_at))+'.')}>Escribir por WhatsApp</a>
     {(a.status==='confirmed'?[['cancelled','Cancelar cita']]:[['confirmed','Confirmar'],['cancelled','Cancelar cita']]).map(([status,label])=><form key={status} action={setAppointment}><input type="hidden" name="id" value={a.id}/><input type="hidden" name="listing_id" value={list.id}/><input type="hidden" name="status" value={status}/><button className={status==='confirmed'?'cta':'cta ghost'} type="submit">{label}</button></form>)}
    </article>)}</div></Sec>}
   <Sec title={edit?'Editar tarjeta':'Crear tarjeta'}>
    <CardEditor key={edit?.id??'nueva-'+list.id+'-'+cards.length} action={saveConnectPage} listingId={list.id} id={edit?.id??null} live={Boolean(edit?.is_public)} canPublish={list.status==='approved'}
     address={'picheapp.com/connect/'+account.public_slug+'/'} photoUrl={edit?.photo_url??null}
     fields={{name:edit?.name??'',slug:edit?.slug??'',job_title:edit?.job_title??'',department:edit?.department??'',work_email:edit?.work_email??'',work_phone:edit?.work_phone??'',work_whatsapp:edit?.work_whatsapp??''}}
     card={{id:null,name:'',role:null,company:list.name,logo:mark?brandUrl(mark.logo_path):null,avatar:profileImage(profile?.avatar_path??null)??edit?.photo_url??null,cover:profileImage(profile?.cover_path??null),color,phone:null,whatsapp:null,email:null,
      profile:profile?.data??emptyProfile,booking:button,qr:null,contact:'#',wallet:walletSigning()?'#':null,google:googleWallet()?'#':null,share:null,business:null}}/>
    {edit&&<p><Link href={route}>Cerrar esta tarjeta</Link></p>}
   </Sec>
   {list&&<Sec title="Botón de cita">
    <form action={saveConnectBooking} className="form panel" key={'cita-'+list.id}>
     <input type="hidden" name="listing_id" value={list.id}/>
     <label className="field">Mostrar en la tarjeta<select name="enabled" defaultValue={booking?.enabled?'yes':'no'}><option value="yes">Sí</option><option value="no">No</option></select></label>
     <label className="field">Texto en español<input name="label_es" maxLength={30} required defaultValue={booking?.label_es??'Agendar cita'} list="cita-es"/></label>
     <label className="field">Texto en inglés<input name="label_en" maxLength={30} required defaultValue={booking?.label_en??'Book now'} list="cita-en"/></label>
     <datalist id="cita-es">{['Agendar cita','Reservar ahora','Reservar mesa','Pedir cotización'].map(x=><option key={x} value={x}/>)}</datalist>
     <datalist id="cita-en">{['Book now','Schedule appointment','Reserve a table','Get a quote'].map(x=><option key={x} value={x}/>)}</datalist>
     <BookingFields row={booking} pichea={Boolean(pichea)}/>
     <button className="cta" type="submit">Guardar botón</button>
    </form>
   </Sec>}
   {brand?.allowed&&list&&<Sec title="Tu marca en la tarjeta"><CardBrandEditor key={list.id} action={saveConnectBrand} listingId={list.id} company={list.name}
     person={cards[0]?{name:cards[0].name,role:cards[0].job_title,phone:cards[0].work_phone,email:cards[0].work_email}:null}
     qr={shown?'/connect/c/'+shown.id+'/qr?format=svg':null} button={button?.href||button?.schedule?button.es:null}
     brand={{color:brand.color,logoBg:brand.logo_bg,mode:brand.strip_mode,logo:brandUrl(brand.logo_path),photo:brandUrl(brand.photo_path)}}/></Sec>}
   <Sec title={'Tarjetas activas: '+cards.filter(x=>x.is_public).length+' / '+account.max_active_cards} last>
    {cards.length===0&&<p>Todavía no tienes tarjetas.</p>}
    {cards.map(card=>{
      const links=makeShareLinks(card.id,account.public_slug,card.slug);
      const live=card.is_public&&list.status==='approved', wallet=walletSigning(), google=googleWallet();
      return <article key={card.id} className="panel form">
       <div><strong>{card.name}</strong><p className="sub">{live?'Publicada':card.is_public?'Oculta: listing sin aprobación':'Borrador'}</p></div>
       <Link href={route+'&edit='+encodeURIComponent(card.id)}>Editar tarjeta</Link>
       {(()=>{const mine=stats.filter(x=>x.card_id===card.id),sum=(k:string)=>mine.filter(x=>x.item===k).reduce((n,x)=>n+x.hits,0),links=[...new Set(mine.map(x=>x.item))].filter(k=>itemName[k]).map(k=>itemName[k]+' '+sum(k)),other=mine.filter(x=>x.item!=='view'&&!itemName[x.item]).reduce((n,x)=>n+x.hits,0);
        return mine.length?<p className="sub">Últimos 30 días: {sum('view')} visitas. Toques: {[...links,...(other?['Enlaces '+other]:[])].join(', ')||'ninguno'}.</p>:null;})()}
       {live&&<><img src={'/connect/c/'+card.id+'/qr?format=svg'} alt={'Código QR de la tarjeta de '+card.name} width={170} height={170}/><a href={'/connect/c/'+card.id+'/qr?format=png&download=1'}>Bajar el código QR</a><a href={links.profile}>Ver la tarjeta</a>{(wallet||google)&&<WalletLink href={wallet?'/connect/c/'+card.id+'/digital-card.pkpass':null} google={google?'/connect/c/'+card.id+'/google-wallet':null}/>}<label className="field">Enlace para grabar en NFC<input type="url" readOnly value={links.nfc}/></label></>}
       <form action={setConnectVisibility}><input type="hidden" name="listing_id" value={list.id}/><input type="hidden" name="id" value={card.id}/><input type="hidden" name="visibility" value={card.is_public?'private':'public'}/><button className="cta" type="submit">{card.is_public?'Desactivar':'Publicar'}</button></form>
      </article>;
    })}
   </Sec>
   </>}
 </PanelShell>;
}
