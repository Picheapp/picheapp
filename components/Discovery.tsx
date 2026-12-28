import SubShell from './panel/SubShell';
import Link from 'next/link';
import { T,Tx } from './I18n';
import TopBar from './TopBar';
import { weatherTowns } from '@/lib/weather-towns';
import type { ReactNode } from 'react';
export function DiscoveryNav(){return <nav className="discovery-nav" aria-label="Pichea"><Link href="/radar">Pichea Radar</Link><Link href="/trip">Pichea Trip</Link><Link href="/perfil/calendario"><T es="Calendario" en="Calendar"/></Link><Link href="/perfil/alertas"><T es="Alertas" en="Alerts"/></Link><Link href="/perfil/reclamaciones"><T es="Reclamaciones" en="Customer cases"/></Link></nav>}
export function DiscoveryPage({title,es,en,back='/',panel,children}:{title:string;es:string;en:string;back?:string;panel?:{base:'/perfil'|'/admin';tab:string};children:ReactNode}){if(panel)return <SubShell base={panel.base} tab={panel.tab} back={back} subtitle={<T es={es} en={en}/>}><div className="discovery">{children}</div></SubShell>;return <><TopBar title={title} back={back}/><div className="discovery"><header className="discovery-intro"><h2><Tx text={title}/></h2><p><T es={es} en={en}/></p></header><DiscoveryNav/>{children}</div></>}
export function TownSelect({value='',name='town'}:{value?:string;name?:string}){return <select name={name} defaultValue={value} aria-label="Municipio / Municipality"><option value=""><T es="Todo Puerto Rico" en="All Puerto Rico"/></option>{weatherTowns.map(t=><option key={t.name} value={t.name}>{t.name}</option>)}</select>}
export function ResultNotice({ok}:{ok?:string}){return ok!==undefined?<div role="status" className={'discovery-notice '+(ok==='ok'?'success':'error')}><T es={ok==='ok'?'Cambios guardados.':'No se pudo completar la acción. Revisa los datos e inténtalo de nuevo.'} en={ok==='ok'?'Changes saved.':'Could not complete the action. Check the details and try again.'}/></div>:null}
export function NoItems({es,en}:{es:string;en:string}){return <p className="discovery-empty"><T es={es} en={en}/></p>}
export function Section({es,en,children}:{es:string;en:string;children:ReactNode}){return <section className="discovery-section"><h3><T es={es} en={en}/></h3>{children}</section>}
export function Field({es,en,children}:{es:string;en:string;children:ReactNode}){return <label className="discovery-field"><span><T es={es} en={en}/></span>{children}</label>}
export function Submit({es,en}:{es:string;en:string}){return <button type="submit" className="discovery-primary"><T es={es} en={en}/></button>}
