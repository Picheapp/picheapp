import Link from 'next/link';
import {db,requireSession} from '@/lib/auth';
import {saveAlert,changeAlert,checkAlerts} from '@/app/actions/discovery';
import {DiscoveryPage,Section,Field,TownSelect,Submit,NoItems,ResultNotice} from '@/components/Discovery';
import {T,LocaleField} from '@/components/I18n';
import {ALERT_TYPES,ALERT_TYPES_EN} from '@/lib/discovery';
import PushToggle from '@/components/PushToggle';
export const dynamic='force-dynamic';
type Rule={id:string;kind:keyof typeof ALERT_TYPES;town:string;enabled:boolean;locale:string};
export default async function Alerts({searchParams}:{searchParams:Promise<{resultado?:string}>}){
 const sp=await searchParams,s=await requireSession('/perfil/alertas'),c=db();
 const r=c?await c.from('smart_alert_rules').select('id,kind,town,enabled,locale').eq('user_id',s.user.id).order('created_at'):null;
 const rules=(r?.data as Rule[])||[];
 return <DiscoveryPage panel={{base:"/perfil",tab:"alertas"}} title="Alertas inteligentes" back="/perfil" es="Elige qué te interesa. Pichea te avisa de nuevos eventos, ofertas y actividades próximas dentro de tu cuenta." en="Choose what interests you. Pichea notifies you about new events, offers and upcoming activities in your account."><ResultNotice ok={sp.resultado}/><PushToggle/>
 <Section es="Crear alerta" en="Create an alert"><form action={saveAlert}><LocaleField/><Field es="Tipo de alerta" en="Alert type"><select name="kind">{Object.entries(ALERT_TYPES).map(([k,v])=><option key={k} value={k}><T es={v} en={ALERT_TYPES_EN[k as keyof typeof ALERT_TYPES]}/></option>)}</select></Field><Field es="Municipio" en="Municipality"><TownSelect/></Field><Submit es="Activar alerta" en="Enable alert"/></form><p className="discovery-hint"><T es="Los recordatorios incluyen tus actividades, reservas confirmadas, boletos pagados y viajes. Se entregan dentro de Pichea, no por SMS ni WhatsApp." en="Reminders include your activities, confirmed bookings, paid tickets and trips. Delivered within Pichea, not via SMS or WhatsApp."/></p></Section>
 <Section es="Mis alertas" en="My alerts"><div className="discovery-list">{rules.map(x=><div className="discovery-item" key={x.id}><h4><T es={ALERT_TYPES[x.kind]} en={ALERT_TYPES_EN[x.kind]}/></h4><small>{x.town||'Puerto Rico'} · <T es={x.enabled?'Activa':'Pausada'} en={x.enabled?'Active':'Paused'}/> · {x.locale.toUpperCase()}</small><form action={changeAlert}><input name="id" type="hidden" value={x.id}/><button className="discovery-secondary" name="operation" value={x.enabled?'pause':'enable'}><T es={x.enabled?'Pausar':'Reactivar'} en={x.enabled?'Pause':'Resume'}/></button><button className="discovery-secondary" name="operation" value="delete"><T es="Eliminar" en="Delete"/></button></form></div>)}</div>{!rules.length&&<NoItems es="Aún no has activado alertas." en="You have not enabled alerts yet."/>}</Section>
 <div className="discovery-actions"><form action={checkAlerts}><Submit es="Buscar novedades ahora" en="Check for updates now"/></form><Link href="/perfil?tab=notificaciones" className="discovery-secondary"><T es="Ver notificaciones" en="View notifications"/></Link></div>
 </DiscoveryPage>
}
