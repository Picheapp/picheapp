import SmartList from '@/components/panel/SmartList';
import {db,requireSession} from '@/lib/auth';
import SubShell from '@/components/panel/SubShell';
import {Sec,Empty} from '@/components/Dash';
import {OperationNotice,OpsCard,Hidden} from '@/components/Operations';
import {consentCRM} from '@/app/actions/operations';
export const dynamic='force-dynamic';
export default async function ContactConsent({searchParams}:{searchParams:Promise<{resultado?:string}>}){
 const q=await searchParams,s=await requireSession('/perfil/contacto'),c=db();
 const [b,w,m,a]=c?await Promise.all([c.from('bookings').select('listing_id').eq('user_id',s.user.id).limit(200),c.from('waitlist_entries').select('listing_id').eq('user_id',s.user.id).limit(200),c.from('conversations').select('ref').eq('customer_id',s.user.id).eq('kind','listing').limit(200),c.from('crm_consents').select('listing_id,phone').eq('user_id',s.user.id)]):[null,null,null,null];
 const ids=[...new Set([...(b?.data||[]).map(x=>x.listing_id),...(w?.data||[]).map(x=>x.listing_id),...(m?.data||[]).map(x=>x.ref),...(a?.data||[]).map(x=>x.listing_id)])];
 const names=c&&ids.length?await c.from('listings').select('id,name').in('id',ids):null;
 return <SubShell base="/perfil" tab="contacto" subtitle="Quién puede escribirte por WhatsApp"><OperationNotice result={q.resultado}/><Sec title="WhatsApp de tus negocios"><p>Elige los negocios que pueden usar el número que tú indiques para seguimiento de tus solicitudes o visitas. Puedes retirar el permiso en cualquier momento; no borra conversaciones previas en WhatsApp.</p>{!ids.length&&<Empty>Aún no tienes negocios con actividad.</Empty>}<SmartList className="ops-grid" placeholder="Buscar negocio">{ids.map(id=>{const row=a?.data?.find(x=>x.listing_id===id);return <OpsCard key={id} title={names?.data?.find(x=>x.id===id)?.name||'Negocio'}><span className="ops-pill">{row?'Autorizado':'Sin permiso'}</span>{row?<form action={consentCRM}><Hidden name="listing_id" value={id}/><Hidden name="operation" value="remove"/><p>Autorizado · {row.phone}</p><button className="btn-s ghost">Retirar autorización</button></form>:<form action={consentCRM} className="form"><Hidden name="listing_id" value={id}/><label>Tu número con código de país<input type="tel" name="phone" required placeholder="+17875551234"/></label><label className="row gap-8"><input type="checkbox" name="consent" value="yes" required/>Autorizo a este negocio a contactarme por WhatsApp para seguimiento de servicio.</label><button className="cta">Autorizar</button></form>}</OpsCard>})}</SmartList></Sec></SubShell>;
}
