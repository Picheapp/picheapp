import SmartList from '@/components/panel/SmartList';
import {db} from '@/lib/auth';
import {replyCase,updateCase} from '@/app/actions/discovery';
import {T,LocalDate} from './I18n';
import {Field,Submit,NoItems} from './Discovery';
import {CASE_CATEGORIES,CASE_CATEGORIES_EN,CASE_STATES,CASE_STATES_EN,nextCaseStates,caseCanMessage} from '@/lib/discovery';
export type CustomerCase={id:string;listing_id:string;source_kind:string;source_id:string;category:keyof typeof CASE_CATEGORIES;subject:string;body:string;state:keyof typeof CASE_STATES;created_at:string;updated_at:string;listings:{name:string}|null};
type Message={id:string;case_id:string;role:'customer'|'merchant'|'admin';body:string;created_at:string};
export const CASE_COLS='id,listing_id,source_kind,source_id,category,subject,body,state,created_at,updated_at,listings(name)';
const roleNames={customer:['Cliente','Customer'],merchant:['Negocio','Business'],admin:['Administración','Administrator']};
export async function CaseCards({cases,role}:{cases:CustomerCase[];role:'customer'|'merchant'|'admin'}){
 const c=db(),r=c&&cases.length?await c.from('case_messages').select('id,case_id,role,body,created_at').in('case_id',cases.map(x=>x.id)).order('created_at'):null;
 const messages=(r?.data as Message[])||[];
 return <>{!cases.length&&<NoItems es="No hay reclamaciones registradas." en="No customer cases have been filed."/>}<SmartList className="discovery-list" per={10}>{cases.map(x=><article className="discovery-item" key={x.id}><small><T es={CASE_CATEGORIES[x.category]} en={CASE_CATEGORIES_EN[x.category]}/> · <LocalDate value={x.created_at}/></small><h4>{x.subject}</h4><div className="row between"><strong>{x.listings?.name||x.listing_id}</strong><span className="ops-pill"><T es={CASE_STATES[x.state]} en={CASE_STATES_EN[x.state]}/></span></div><p>{x.body}</p>
 {messages.filter(m=>m.case_id===x.id).map(m=><div key={m.id} className="discovery-message"><small><T es={roleNames[m.role][0]} en={roleNames[m.role][1]}/> · <LocalDate value={m.created_at}/></small><p>{m.body}</p></div>)}
 {(caseCanMessage(x.state)||(role==='admin'&&nextCaseStates(x.state).length>0))&&<details className="zp-more"><summary><T es="Responder o actualizar" en="Reply or update"/></summary>{caseCanMessage(x.state)&&<form action={replyCase}><input type="hidden" name="id" value={x.id}/><input name="role" type="hidden" value={role}/><Field es="Escribir respuesta privada" en="Write private reply"><textarea name="body" required minLength={2} maxLength={1800}/></Field><Submit es="Enviar respuesta" en="Send reply"/></form>}
 {role==='admin'&&nextCaseStates(x.state).length>0&&<form action={updateCase}><input type="hidden" name="id" value={x.id}/><Field es="Cambiar estado" en="Change status"><select name="state">{nextCaseStates(x.state).map(k=><option key={k} value={k}><T es={CASE_STATES[k as keyof typeof CASE_STATES]} en={CASE_STATES_EN[k as keyof typeof CASE_STATES]}/></option>)}</select></Field><Field es="Motivo o resolución" en="Reason or resolution"><textarea name="body" required minLength={3} maxLength={1800}/></Field><Submit es="Actualizar caso" en="Update case"/></form>}</details>}
 </article>)}</SmartList></>
}
