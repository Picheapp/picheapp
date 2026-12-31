import Inbox from '@/components/connect/Inbox';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db, requireSession } from '@/lib/auth';
import { connectEnabled, validCardId, type CardDraft } from '@/lib/connect-server';
import { makeShareLinks } from '@/lib/connect-card';
import { saveConnectBooking, saveConnectBrand, saveConnectPage, setAppointment, setConnectVisibility } from '@/app/actions/connect';
import { assignGratisMember } from '@/app/actions/connect-gratis-group';
import { redeemConnectPromo } from '@/app/actions/connect-promo';
import { normalizePromo, validPromo, WHATSAPP_OFFER } from '@/lib/connect-promo-code';
import { Sec } from '@/components/Dash';
import PanelShell from '../PanelShell';
import CardBrandEditor from '@/components/CardBrandEditor';
import { palette } from '@/lib/connect-brand';
import { brandUrl, readBrand } from '@/lib/connect-brand-server';
import { picheaBooking, readBooking } from '@/lib/connect-booking';
import CardEditor from '@/components/connect/CardEditor';
import BookingFields from '@/components/connect/BookingFields';
import { profileImage, readProfile } from '@/lib/connect-profile-server';
import { emptyProfile } from '@/lib/connect-profile';
import Steps from '@/components/connect/Steps';
import CardShare from '@/components/connect/CardShare';
import css from '@/components/connect/panel.module.css';
import ConnectOverview from '@/components/connect/Overview';
import { googleWallet } from '@/lib/google-wallet';
import WalletLink from '@/components/WalletLink';
import { walletSigning } from '@/lib/digital-wallet';

export const dynamic='force-dynamic';
export const metadata={title:'Digital Business Cards — PICHEA Connect'};
type Listing={id:string;name:string;status:string};
type Account={listing_id:string;public_slug:string;max_active_cards:number;enabled:boolean};
type Card=CardDraft & {id:string;listing_id:string;is_public:boolean};
type Appointment={id:string;name:string;phone:string;note:string|null;starts_at:string;status:string};
type Stat={card_id:string;day:string;item:string;hits:number};
const when=new Intl.DateTimeFormat('es-PR',{weekday:'long',day:'numeric',month:'long',hour:'numeric',minute:'2-digit',timeZone:'America/Puerto_Rico'});
// Cómo se agrupan los toques que cuenta /connect/c/[id]/hit.
const scanItems=['qr','nfc'], walletItems=['apple','google'], notTaps=['view',...scanItems,...walletItems,'contact'];
function totals(rows:Stat[]){
 const sum=(keys:string[])=>rows.filter(x=>keys.includes(x.item)).reduce((n,x)=>n+x.hits,0);
 return {views:sum(['view']),scans:sum(scanItems),contacts:sum(['contact']),wallet:sum(walletItems),taps:rows.filter(x=>!notTaps.includes(x.item)).reduce((n,x)=>n+x.hits,0)};
}
function Spark({rows}:{rows:Stat[]}){
 const days=Array.from({length:30},(_,i)=>new Date(Date.now()-(29-i)*86_400_000).toISOString().slice(0,10));
 const v=days.map(d=>rows.filter(x=>x.day===d&&x.item==='view').reduce((n,x)=>n+x.hits,0)),max=Math.max(1,...v),w=300,h=64;
 const pts=v.map((y,i)=>[i*(w/29),h-6-(y/max)*(h-14)]);
 const line=pts.map(([x,y],i)=>(i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)).join(' ');
 return <svg className={css.spark} viewBox={'0 0 '+w+' '+h} preserveAspectRatio="none" role="img" aria-label="Visitas por día, últimos 30 días">
  <defs><linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f52235" stopOpacity=".45"/><stop offset="1" stopColor="#f52235" stopOpacity="0"/></linearGradient></defs>
  <path d={line+' L'+w+' '+h+' L0 '+h+' Z'} fill="url(#sparkFill)"/><path d={line} fill="none" stroke="#ff5a47" strokeWidth="2.5" vectorEffect="non-scaling-stroke"/></svg>;
}
const steps:[string,string][]=[
 ['Escoge tu negocio','Arriba salen tus negocios. El que dice "Connect" ya tiene tarjetas; toca otro para cambiar.'],
 ['Crea la tarjeta','En el paso "Tarjeta", toca "Nueva tarjeta" y pon tu nombre, puesto, teléfono, WhatsApp y email de trabajo.'],
 ['Ponle fotos y estilo','Sube la foto de portada y la de perfil, escoge el fondo y el brillo, y añade tus enlaces y videos.'],
 ['Botón de cita','En "Botón de cita" pones el texto en español e inglés y escoges calendario propio, Booking Pro o un enlace.'],
 ['Publícala y compártela','Toca "Publicar". Copia el enlace, compártelo por WhatsApp, imprime el código QR o grábalo en una tarjeta NFC.'],
 ['Guárdala en el Wallet','Desde este panel puedes añadir tu tarjeta a Apple Wallet en iPhone o a Google Wallet en Android. Quien escanea el QR puede guardar tu contacto, no añadir tu pase.'],
 ['Mira tus números','En "Tus números" ves visitas, escaneos del QR, toques en guardar contacto, Wallet y toques de los últimos 30 días.'],
];

export default async function ConnectPanel({searchParams}:{searchParams:Promise<{listing?:string;edit?:string;qr?:string;new?:string;copy?:string;ok?:string;error?:string;cupon?:string}>}){
 if(!connectEnabled()) notFound();
 const sp=await searchParams,s=await requireSession('/panel/connect'),c=db();
 const listingRes=await c?.from('listings').select('id,name,status').eq('owner_id',s.user.id).order('name').limit(100);
 if(!c||listingRes?.error) return <PanelShell se={s} tab="connect" subtitle="Pichea Connect"><p role="alert">No pudimos cargar tus negocios. <Link href="/panel/connect">Volver a intentar</Link></p></PanelShell>;
 const owned=(listingRes?.data??[]) as Listing[];
 // Sin escoger, abre el primer negocio que ya tiene Connect, no el primero en orden alfabético.
 const accRes=owned.length&&c?await c.from('connect_accounts').select('listing_id,public_slug,max_active_cards,enabled').in('listing_id',owned.map(x=>x.id)).eq('activated_owner_id',s.user.id).limit(100):null;
 const accounts=(accRes?.data??[]) as Account[], withConnect=new Set(accounts.filter(a=>a.enabled).map(a=>a.listing_id));
 const list=owned.find(x=>x.id===sp.listing)??owned.find(x=>withConnect.has(x.id))??owned[0];
 const account=(list&&accounts.find(a=>a.listing_id===list.id))??null;
 const cardsRes=account&&c?await c.from('connect_cards').select('id,listing_id,slug,name,job_title,department,work_email,work_phone,work_whatsapp,photo_url,quick_links,is_public').eq('listing_id',account.listing_id).order('created_at',{ascending:true}).limit(1000):null;
 if(accRes?.error||cardsRes?.error) return <PanelShell se={s} tab="connect" subtitle="Pichea Connect"><p role="alert">No pudimos consultar tus tarjetas. <Link href="/panel/connect">Volver a intentar</Link></p></PanelShell>;
 const cards=(cardsRes?.data??[]) as Card[];
 const inbox=account?.enabled&&c&&cards.length?await c.from('connect_card_contacts').select('id,card_id,name,email,phone,note,created_at').eq('recipient_id',s.user.id).in('card_id',cards.map(card=>card.id)).order('created_at',{ascending:false}).limit(50):null;
 const [brand,booking,pichea]=account?.enabled?await Promise.all([readBrand(account.listing_id),readBooking(account.listing_id),picheaBooking(account.listing_id).catch(()=>null)]):[null,null,null];
 const shown=cards.find(x=>x.is_public&&list?.status==='approved');
 const edit=sp.edit&&validCardId(sp.edit)?cards.find(x=>x.id===sp.edit):undefined;
 const template=!edit&&sp.new==='1'&&sp.copy&&validCardId(sp.copy)?cards.find(x=>x.id===sp.copy):undefined;
 const qrCard=list?.status==='approved'&&sp.qr&&validCardId(sp.qr)?cards.find(x=>x.id===sp.qr&&x.is_public):undefined;
 const since=new Date(Date.now()-29*86_400_000).toISOString().slice(0,10);
 const [apptRes,statRes,profile,qrProfile]=account?.enabled&&c?await Promise.all([
  c.from('connect_appointments').select('id,name,phone,note,starts_at,status').eq('listing_id',account.listing_id).neq('status','cancelled').gte('starts_at',new Date(Date.now()-86_400_000).toISOString()).order('starts_at').limit(200),
  cards.length?c.from('connect_stats').select('card_id,day,item,hits').in('card_id',cards.map(x=>x.id)).gte('day',since).limit(5000):null,
  edit?readProfile(edit):template?readProfile(template):null,
  qrCard?readProfile(qrCard):null,
 ]):[null,null,null,null];
 const freeRes=account?.enabled&&c?await c.from('connect_promo_redemptions').select('free_until,code').eq('owner_id',s.user.id).eq('listing_id',account.listing_id).is('ended_at',null).not('free_until','is',null).order('free_until',{ascending:false}).limit(1).maybeSingle():null;
 const freeUntil=(freeRes?.data as {free_until:string}|null)?.free_until??null;
 const groupPromo=freeRes?.data?.code===WHATSAPP_OFFER&&freeUntil!==null&&Date.parse(freeUntil)>Date.now();
 const extra=groupPromo&&account?await c.from('connect_gratis_members').select('email,card_id').eq('listing_id',account.listing_id).maybeSingle():null;
 const appointments=(apptRes?.data??[]) as Appointment[], stats=(statRes?.data??[]) as Stat[];
 const toConfirm=appointments.filter(a=>a.status!=='confirmed' && Date.parse(a.starts_at)>=Date.now()).length;
 const mark=brand?.allowed?brand:null, color=mark?.color??'#13264b';
 const qrPalette=palette(color,mark?.logo_bg), qrLogo=mark?brandUrl(mark.logo_path):null;
 const qrAvatar=profileImage(qrProfile?.avatar_path??null)??qrCard?.photo_url, qrCover=profileImage(qrProfile?.cover_path??null);
 const button=booking?.enabled?{es:booking.label_es,en:booking.label_en,href:booking.mode==='link'?booking.href:booking.mode==='pichea'?pichea:null,schedule:booking.mode==='calendar'?booking:null}:null;
 const route='/panel/connect?listing='+encodeURIComponent(list?.id??'');
 const wallet=walletSigning(), google=googleWallet(), all=totals(stats), live=cards.filter(x=>x.is_public).length;
 const firstLive=list?.status==='approved'?cards.find(x=>x.is_public):undefined;
 const showEditor=Boolean(edit)||sp.new==='1'||cards.length===0;
 const promo=typeof sp.cupon==='string'&&validPromo(normalizePromo(sp.cupon))?normalizePromo(sp.cupon):'';
 return <PanelShell se={s} tab="connect" subtitle="Pichea Connect · Edita y comparte las tarjetas de tu negocio" empty={!owned.length&&!promo}
     ok={typeof sp.ok==='string'?sp.ok.slice(0,180):null} error={typeof sp.error==='string'?sp.error.slice(0,180):null}>
  <div className={css.wrap}>
  {owned.length>1&&<nav className={css.top} aria-label="Tus negocios"><h2>Negocio</h2>{owned.map(x=><Link key={x.id} className={css.chip} href={'/panel/connect?listing='+encodeURIComponent(x.id)} aria-current={x.id===list?.id?'page':undefined}>{x.name}{withConnect.has(x.id)&&<small>Connect</small>}</Link>)}</nav>}
  {promo === WHATSAPP_OFFER && <Sec title="Oferta GRATIS2027"><p>Esta oferta se solicita y se confirma antes de activar.</p><Link className="cta" href="/tarjeta-digital?cupon=GRATIS2027#inscribirme">Solicitar la oferta</Link></Sec>}
  {!list ? (promo === WHATSAPP_OFFER ? null : <Sec title={'Usa tu código '+promo} last><div id="codigo"><p>Para activar tu tarjeta digital gratis, primero añade tu negocio en Pichea. Cuando lo publiques, vuelve a este enlace y toca "Activar gratis".</p><Link className="cta" href="/publicar">Añadir mi negocio</Link><p className="sub">Tu enlace: picheapp.com/panel/connect?cupon={promo}</p></div></Sec>) :
  !account?.enabled ? <Sec title="Activa PICHEA Connect" last><p>{list.name} todavía no tiene tarjetas digitales.{withConnect.size>0&&' Tus tarjetas están en el negocio que dice "Connect" arriba.'} Tu ficha sigue gratis: Connect es una suscripción aparte y no requiere una membresía Pro o Premium.</p>
   {!account&&promo !== WHATSAPP_OFFER&&<form id="codigo" action={redeemConnectPromo} className="form panel">
    <input type="hidden" name="listing_id" value={list.id}/>
    <label className="field">¿Tienes un código promocional?<input name="code" defaultValue={promo} placeholder="Tu código" maxLength={40} autoCapitalize="characters" autoComplete="off" spellCheck={false} required/></label>
    <button type="submit" className="cta">Activar gratis</button>
    <p className="sub">Se activa al momento para {list.name}, gratis por el tiempo que da el código (GRATIS2027 da 1 año). No te pedimos tarjeta de crédito.{list.status!=='approved'&&' Podrás crear tus tarjetas enseguida y publicarlas cuando aprobemos tu negocio.'}</p>
   </form>}
   <Link className={account?'cta':css.btn} href="/tarjeta-digital#inscribirme">Solicitar activación</Link><Link className={css.btn} href="/tarjeta-digital#planes">Comparar planes</Link></Sec> :
   <>
   {freeUntil&&<p className="sub">Tu tarjeta digital es gratis hasta el {new Date(freeUntil).toLocaleDateString('es-PR',{day:'numeric',month:'long',year:'numeric',timeZone:'America/Puerto_Rico'})}. Después puedes escoger un plan para seguir usándola.</p>}
   <Steps key={list.id} label="Menú de Pichea Connect" start={showEditor||qrCard?'tarjeta':'resumen'} steps={[
    {key:'resumen',label:'Resumen',icon:'grid',hint:'Todo en una vista',content:<ConnectOverview business={list.name} route={route} max={account.max_active_cards} freeUntil={freeUntil} error={Boolean(statRes?.error)}
     stats={stats} qrHref={firstLive?route+'&qr='+encodeURIComponent(firstLive.id)+'&paso=tarjeta#qr-presentacion':null}
     cards={cards.map(card=>({id:card.id,name:card.name,role:[card.job_title,card.department].filter(Boolean).join(' · '),photo:card.photo_url,live:card.is_public&&list.status==='approved',hidden:card.is_public&&list.status!=='approved',profile:card.is_public&&list.status==='approved'?makeShareLinks(card.id,account.public_slug,card.slug).profile:null}))}
     contacts={(inbox?.data??[]).map(x=>({id:x.id,name:x.name,created_at:x.created_at,card:cards.find(card=>card.id===x.card_id)?.name||'tu tarjeta'}))}
     appts={appointments.map(a=>({id:a.id,name:a.name,starts_at:a.starts_at,status:a.status}))}
     setup={[
      {key:'crear',label:'Crea tu primera tarjeta',done:cards.length>0,href:route+'&new=1&paso=tarjeta'},
      {key:'publicar',label:'Publica una tarjeta',done:live>0,href:route+'&paso=tarjeta'},
      {key:'foto',label:'Pon tu foto de perfil',done:cards.some(card=>card.photo_url),href:cards[0]?route+'&edit='+encodeURIComponent(cards[0].id)+'&paso=tarjeta#marca-fotos':route+'&new=1&paso=tarjeta'},
      ...(brand?.allowed?[{key:'logo',label:'Sube el logo de tu negocio',done:Boolean(brand.logo_path),href:route+'&paso=marca'}]:[]),
      {key:'cita',label:'Enciende el botón de cita',done:Boolean(button),href:route+'&paso=cita'},
      {key:'compartir',label:'Comparte tu QR o enlace',done:all.scans+stats.filter(x=>x.item==='share').reduce((n,x)=>n+x.hits,0)>0,href:firstLive?route+'&qr='+encodeURIComponent(firstLive.id)+'&paso=tarjeta#qr-presentacion':route+'&paso=tarjeta'},
     ]}/>},
    {key:'tarjeta',label:'Tarjeta',icon:'idcard',hint:live+' de '+account.max_active_cards+' activas',pager:!showEditor,content:<>
    {qrCard&&<section id="qr-presentacion" className={css.qrPresentation} aria-labelledby="qr-nombre">
    <div className={css.qrDisplay} style={{background:qrPalette.bg,color:qrPalette.fg}}>
     {qrCover&&<img className={css.qrCover} src={qrCover} alt="" />}
     <div className={css.qrIdentity}>{qrAvatar&&<img src={qrAvatar} alt="" />}{qrLogo&&qrLogo!==qrAvatar&&<img src={qrLogo} alt="" />}</div>
     <h3 id="qr-nombre">{qrCard.name}</h3><p>{list.name} · Escanea para abrir mi tarjeta</p>
     <img className={css.qrCode} src={'/connect/c/'+qrCard.id+'/qr?format=svg'} alt={'Código QR de '+qrCard.name} width={240} height={240}/>
    </div>
    <p className="sub">Esta vista usa tu marca y las fotos disponibles sin tapar el código QR. Apple Wallet y Google Wallet muestran los elementos que admite cada plataforma; si ya guardaste un pase, puede que tengas que añadirlo de nuevo.</p>
    <Link href={route+'&paso=marca'}>Editar marca</Link>{' · '}<Link href={route}>Cerrar presentación</Link>
   </section>}
   {showEditor?<Sec title={edit?'Editar tarjeta de '+edit.name:'Crear tarjeta nueva'}>
    {cards.length>0&&<p><Link href={route+'&paso=tarjeta'}>Volver a tus tarjetas</Link></p>}
    {template&&<p>Copiamos el estilo y los enlaces de {template.name}. Revisa los enlaces y añade los datos de la nueva persona antes de publicar.</p>}
    <CardEditor key={template?.id??edit?.id??'nueva-'+list.id+'-'+cards.length} action={saveConnectPage} listingId={list.id} id={edit?.id??null} live={Boolean(edit?.is_public)} canPublish={list.status==='approved'}
     address={'picheapp.com/connect/'+account.public_slug+'/'} photoUrl={edit?.photo_url??null}
     fields={{name:edit?.name??'',slug:edit?.slug??'',job_title:edit?.job_title??'',department:edit?.department??'',work_email:edit?.work_email??'',work_phone:edit?.work_phone??'',work_whatsapp:edit?.work_whatsapp??''}}
     card={{id:null,name:'',role:null,company:list.name,logo:mark?brandUrl(mark.logo_path):null,avatar:template?null:profileImage(profile?.avatar_path??null)??edit?.photo_url??null,cover:template?null:profileImage(profile?.cover_path??null),color,phone:null,whatsapp:null,email:null,
      profile:template&&profile?{...emptyProfile,background:profile.data.background,shape:profile.data.shape,shine:profile.data.shine,hologram:profile.data.hologram,buttonColor:profile.data.buttonColor,links:profile.data.links}:profile?.data??emptyProfile,gallery:template?undefined:profile?.galleryUrls,booking:button,qr:null,contact:'#',wallet:wallet?'#':null,google:google?'#':null,share:null,business:null}}/>
    
   </Sec>:
   <Sec title={'Tus tarjetas · '+live+' de '+account.max_active_cards+' activas'}>
   <Link className={css.action+' '+css.hot} href={route+'&new=1&paso=tarjeta'}><i aria-hidden="true">＋</i><span>Nueva tarjeta<b>{live} de {account.max_active_cards} activas</b></span></Link>
    <div className={css.cards}>{cards.map(card=>{
      const links=makeShareLinks(card.id,account.public_slug,card.slug), mine=totals(stats.filter(x=>x.card_id===card.id));
      const isLive=card.is_public&&list.status==='approved', role=[card.job_title,card.department].filter(Boolean).join(' · ');
      return <article key={card.id} className={css.card}>
       <div className={css.cardTop}>
        <div className={css.face}>{card.photo_url?<img src={card.photo_url} alt=""/>:<span aria-hidden="true">{card.name.trim()[0]?.toUpperCase()}</span>}</div>
        <div><h3>{card.name}</h3>{role&&<p>{role}</p>}<span className={css.badge+' '+(isLive?css.live:card.is_public?css.warn:'')}>{isLive?'Publicada':card.is_public?'Oculta: el negocio espera aprobación':'Borrador'}</span></div>
       </div>
       <div className={css.mini}><div><strong>{mine.views}</strong><span>Visitas</span></div><div><strong>{mine.scans}</strong><span>Escaneos</span></div><div><strong>{mine.contacts}</strong><span>Toques en guardar</span></div><div><strong>{mine.wallet}</strong><span>Wallet</span></div></div>
       <div className={css.body}>
        {isLive&&<div className={css.qr}><img src={'/connect/c/'+card.id+'/qr?format=svg'} alt={'Código QR de la tarjeta de '+card.name} width={104} height={104}/></div>}
        <div className={css.btns}>
         {isLive&&<a className={css.btn+' '+css.dark+' '+css.wide} href={links.profile} target="_blank" rel="noreferrer">Ver la tarjeta</a>}
         <Link className={css.btn} href={route+'&edit='+encodeURIComponent(card.id)+'&paso=tarjeta'}>Editar</Link>
        <Link className={css.btn} href={route+'&new=1&copy='+encodeURIComponent(card.id)+'&paso=tarjeta'}>Copiar diseño y enlaces</Link>
         {isLive&&<><Link className={css.btn} href={route+'&qr='+encodeURIComponent(card.id)+'&paso=tarjeta#qr-presentacion'}>Mostrar mi QR</Link><CardShare url={links.profile} nfc={links.nfc} name={card.name}/><a className={css.btn} href={'/connect/c/'+card.id+'/qr?format=png&download=1'}>Bajar QR</a></>}
        </div>
       </div>
       {isLive&&!wallet&&!google&&<p>Wallet no está disponible ahora. Puedes mostrar el QR o compartir tu enlace.</p>}
        {isLive&&(wallet||google)&&<div className={css.wallets}><WalletLink href={wallet?'/connect/c/'+card.id+'/digital-card.pkpass':null} google={google?'/connect/c/'+card.id+'/google-wallet':null}/></div>}
       <div className={css.foot}><form action={setConnectVisibility}><input type="hidden" name="listing_id" value={list.id}/><input type="hidden" name="id" value={card.id}/><input type="hidden" name="visibility" value={card.is_public?'private':'public'}/><button className={css.btn+(card.is_public?'':' '+css.dark)} type="submit">{card.is_public?'Desactivar':'Publicar'}</button></form></div>
      </article>;
    })}</div>
   </Sec>}
   <details className={css.guide}>
    <summary>Cómo funciona tu tarjeta digital <span>Ver los pasos</span></summary>
    <ol>{steps.map(([t,d])=><li key={t}><strong>{t}</strong>{d}</li>)}</ol>
   </details>
   {groupPromo&&account&&<div id="usuario-adicional"><Sec title="Usuario adicional">
    <p>Esta persona solo podrá editar los datos de su tarjeta. No tendrá acceso al negocio, las citas ni el buzón.</p>
    {extra?.error?<p role="alert">No pudimos cargar el acceso adicional.</p>:cards.length?<form className="form panel" action={assignGratisMember}>
      <input type="hidden" name="listing_id" value={account.listing_id}/>
      <label className="field">Su tarjeta<select name="card_id" defaultValue={extra?.data?.card_id??''} required><option value="">Escoge su tarjeta</option>{cards.map(card=><option key={card.id} value={card.id}>{card.name}</option>)}</select></label>
      <label className="field">Correo con el que entra a Pichea<input type="email" name="email" maxLength={254} defaultValue={extra?.data?.email??''} required/></label>
      <button type="submit" className="cta">Guardar acceso adicional</button>
      <Link href="/panel/connect/mi-tarjeta" className="btn-s ghost">Enlace para el usuario adicional</Link>
    </form>:<p>Crea la tarjeta de tu compañero antes de asignarle acceso.</p>}
    {extra?.data&&<form action={assignGratisMember}><input type="hidden" name="listing_id" value={account.listing_id}/><input type="hidden" name="remove" value="yes"/><button type="submit" className="btn-s ghost">Quitar acceso adicional</button></form>}
   </Sec></div>}
    </>},
    {key:'contactos',label:'Contactos',icon:'users',hint:inbox?.data?.length?inbox.data.length+(inbox.data.length===1?' recibido':' recibidos'):'Mensajes recibidos',content:<>
 <Sec title="Contactos recibidos"><p>Hasta 50 contactos recientes de tus tarjetas.</p>
 {inbox?.error?<p role="status">El buzón todavía no está disponible.</p>:inbox?.data?.length?<Inbox key={list.id} rows={inbox.data.map(le=>({...le,card:cards.find(card=>card.id===le.card_id)?.name||'Tarjeta'}))}/>:<p>No hay mensajes todavía. {cards[0]?<Link href={route+'&edit='+encodeURIComponent(cards[0].id)+'&paso=tarjeta#editar-formulario'}>Activa el formulario en la tarjeta de {cards[0].name}</Link>:'Cuando crees tu tarjeta, activa ahí el formulario de contacto.'}</p>}</Sec>
    </>},
    {key:'marca',label:'Marca',icon:'sparkles',hint:'Logo, colores y fotos',content:<>
   <Sec title="Marca"><p>Personaliza tu tarjeta desde aquí. El logo y el color son del negocio; la foto de perfil y la portada se guardan para cada tarjeta.</p>
    {brand?.allowed&&<div><h3>Logo, color y estilo del negocio</h3><p className="sub">Estos cambios aplican a las tarjetas de este negocio.</p><CardBrandEditor key={list.id} action={saveConnectBrand} listingId={list.id} company={list.name}
     person={cards[0]?{name:cards[0].name,role:cards[0].job_title,phone:cards[0].work_phone,email:cards[0].work_email}:null}
     qr={shown?'/connect/c/'+shown.id+'/qr?format=svg':null} button={button?.href||button?.schedule?button.es:null}
     brand={{color:brand.color,logoBg:brand.logo_bg,mode:brand.strip_mode,logo:brandUrl(brand.logo_path),photo:brandUrl(brand.photo_path)}}/></div>}
    {!brand?.allowed&&<p className="sub">La edición del logo y color del negocio no está habilitada en esta cuenta. Puedes cambiar las fotos de cada tarjeta en su editor.</p>}
    {cards.length>0&&<div><h3>Foto de perfil y portada</h3><p className="sub">Escoge la tarjeta que quieres personalizar.</p><ul>{cards.map(c=><li key={c.id}><Link href={route+'&edit='+encodeURIComponent(c.id)+'&paso=tarjeta#marca-fotos'}>Editar fotos de {c.name}</Link></li>)}</ul></div>}
   </Sec>
    </>},
    {key:'booking',label:'Booking Pro',icon:'calendar',hint:toConfirm?toConfirm+' por confirmar':'Citas y servicios',alert:toConfirm>0,content:<>
   <Sec title="Booking Pro"><p>Organiza tus servicios, horarios y equipo en tu agenda de Pichea.</p><Link className="cta" href="/panel/agenda">Abrir Booking Pro</Link></Sec>
   {apptRes?.error&&<p role="alert">No se pudieron consultar las citas. Vuelve a cargar el panel.</p>}
   {appointments.length>0&&<Sec title="Citas pedidas desde tu tarjeta"><div className="form">{appointments.map(a=><article key={a.id} className="panel form">
     <div><span className={css.badge}>{a.status==='confirmed'?'Confirmada':Date.parse(a.starts_at)<Date.now()?'Hora pasada':'Por confirmar'}</span> <strong>{when.format(new Date(a.starts_at))}</strong><p>{a.name}, <a href={'tel:'+a.phone}>{a.phone.replace(/^\+1(\d{3})(\d{3})(\d{4})$/,'$1-$2-$3')}</a></p>{a.note&&<p className="sub">{a.note}</p>}<p className="sub">{a.status==='confirmed'?'Confirmada':'Por confirmar'}</p></div>
     <a href={'https://wa.me/'+a.phone.replace(/\D/g,'')+'?text='+encodeURIComponent('Hola, '+a.name+'. Te escribo de '+list.name+' sobre tu cita: '+when.format(new Date(a.starts_at))+'.')}>Escribir por WhatsApp</a>
     {(a.status==='confirmed'?[['cancelled','Cancelar cita']]:[['confirmed','Confirmar'],['cancelled','Cancelar cita']]).map(([status,label])=><form key={status} action={setAppointment}><input type="hidden" name="id" value={a.id}/><input type="hidden" name="listing_id" value={list.id}/><input type="hidden" name="status" value={status}/><button className={status==='confirmed'?'cta':'cta ghost'} type="submit">{label}</button></form>)}
    </article>)}</div></Sec>}
    </>},
    {key:'cita',label:'Botón de cita',icon:'hand',hint:button?'Encendido':'Apagado',content:<>
   <Sec title="Botón de cita">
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
   </Sec>
    </>},
    {key:'numeros',label:'Tus números',icon:'pulse',hint:'Últimos 30 días',content:<>
   <section className={css.stats} aria-label="Estadísticas de tus tarjetas">
    <div className={css.statsHead}><h2>Tus números</h2><p>Últimos 30 días, todas las tarjetas de {list.name}</p></div>
    {!statRes?.error&&<div className={css.tiles}>
     <div className={css.tile}><span>Visitas</span><strong>{all.views}</strong></div>
     <div className={css.tile}><span>Escaneos QR y NFC</span><strong>{all.scans}</strong></div>
     <div className={css.tile}><span>Toques en guardar contacto</span><strong>{all.contacts}</strong></div>
     <div className={css.tile}><span>Clics en Wallet</span><strong>{all.wallet}</strong></div>
     <div className={css.tile}><span>Toques en botones</span><strong>{all.taps}</strong></div>
    </div>}
    {statRes?.error?<p role="alert">No se pudieron cargar todas las estadísticas. Inténtalo de nuevo.</p>:<>
    <Spark rows={stats}/>
    <details className={css.guide+' '+css.onDark}><summary>Ver actividad por acción</summary>
      {([['qr','Código QR'],['nfc','NFC'],['chat','WhatsApp'],['mail','Email'],['phone','Llamadas'],['booking','Citas'],['share','Compartir'],['apple','Apple Wallet'],['google','Google Wallet']]).map(([id,label])=>{
        const hits=stats.filter(s=>s.item===id).reduce((sum,s)=>sum+s.hits,0);
        return <div key={id} style={{display:'grid',gridTemplateColumns:'minmax(90px,1fr) 1fr auto',alignItems:'center',gap:10,paddingBlock:5}}>
          <span>{label}</span><meter aria-label={label} style={{width:'100%'}} min={0} max={Math.max(1,all.taps+all.scans+all.wallet)} value={hits}/><b>{hits}</b>
        </div>
      })}
      <p>Estos números cuentan toques en los botones. La confirmación de una cita o el guardado de un contacto ocurre después.</p>
    </details></>}
   </section>
    </>},
   ]}/>
   </>}
  </div>
 </PanelShell>;
}
