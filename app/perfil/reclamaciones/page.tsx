import {db,requireSession} from '@/lib/auth';
import {openCase} from '@/app/actions/discovery';
import {DiscoveryPage,Section,Field,Submit,NoItems,ResultNotice} from '@/components/Discovery';
import {CaseCards,CASE_COLS,type CustomerCase} from '@/components/CustomerCases';
import {T} from '@/components/I18n';
import {CASE_CATEGORIES,CASE_CATEGORIES_EN} from '@/lib/discovery';
export const dynamic='force-dynamic';
type Source={id:string;listing_id:string;status:string;created_at:string;listings:{name:string}|null};
export default async function Claims({searchParams}:{searchParams:Promise<{resultado?:string}>}){
 const sp=await searchParams,s=await requireSession('/perfil/reclamaciones'),c=db();
 let cases:CustomerCase[]=[],sources:{value:string;label:string;kind:string}[]=[];
 if(c){const [r,b,o]=await Promise.all([c.from('customer_cases').select(CASE_COLS).eq('user_id',s.user.id).order('updated_at',{ascending:false}).limit(100),c.from('bookings').select('id,listing_id,status,created_at,listings(name)').eq('user_id',s.user.id).order('created_at',{ascending:false}).limit(100),c.from('orders').select('id,listing_id,status,created_at,listings(name)').eq('buyer_id',s.user.id).order('created_at',{ascending:false}).limit(100)]);
 cases=(r.data as unknown as CustomerCase[])||[];
 for(const [kind,rows] of [['booking',b.data],['order',o.data]] as const)for(const x of ((rows||[]) as unknown as Source[]))if(x.listing_id&&!cases.some(k=>k.source_kind===kind&&k.source_id===x.id))sources.push({value:kind+':'+x.id,kind,label:(x.listings?.name||x.listing_id)+' · '+x.created_at.slice(0,10)});
 }
 return <DiscoveryPage panel={{base:"/perfil",tab:"reclamaciones"}} title="Reclamaciones" back="/perfil" es="Reporta un problema relacionado con una reserva o compra de Pichea. Sigue el caso de forma privada." en="Report an issue with a Pichea booking or purchase. Follow your case privately."><ResultNotice ok={sp.resultado}/>
 <Section es="Mis reclamaciones" en="My cases"><CaseCards cases={cases} role="customer"/></Section> <Section es="Radicar una reclamación" en="File a customer case">{sources.length?<form action={openCase}><Field es="Reserva o compra" en="Booking or purchase"><select name="source" required>{sources.map(x=><option key={x.value} value={x.value}>{x.label} · <T es={x.kind==='booking'?'Reserva':'Compra'} en={x.kind==='booking'?'Booking':'Purchase'}/></option>)}</select></Field><Field es="Motivo" en="Reason"><select name="category">{Object.entries(CASE_CATEGORIES).map(([k,v])=><option key={k} value={k}><T es={v} en={CASE_CATEGORIES_EN[k as keyof typeof CASE_CATEGORIES]}/></option>)}</select></Field><Field es="Asunto" en="Subject"><input name="subject" required minLength={3} maxLength={100}/></Field><Field es="Describe lo ocurrido" en="Describe what happened"><textarea name="body" required minLength={10} maxLength={1800}/></Field><Submit es="Radicar reclamación" en="Submit case"/></form>:<NoItems es="No tienes reservas o compras disponibles para una nueva reclamación." en="You have no eligible bookings or purchases for a new case."/>}<p className="discovery-hint"><T es="Solo tú, el negocio y el equipo autorizado de Pichea pueden ver la reclamación. No incluyas datos financieros ni contraseñas. No se emiten reembolsos automáticamente." en="Only you, the business and authorized Pichea staff can see the case. Do not include financial details or passwords. Refunds are not automatically issued."/></p></Section></DiscoveryPage>
}
