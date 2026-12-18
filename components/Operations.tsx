import Link from 'next/link';
import type {ReactNode} from 'react';
import { Notice } from '@/components/Dash';
export function OperationNotice({result}:{result?:string}){return result?<Notice kind={result==='ok'?'ok':'err'}>{result==='ok'?'Acción completada.':'No pudimos completar la acción. Verifica los datos, permisos o disponibilidad.'}</Notice>:null;}
export function BusinessPicker({listings,id,base}:{listings:{id:string;name:string}[];id:string;base:string}){return <div className="ops-picker"><form action={base} method="get" className="form"><label htmlFor="ops-business">Negocio</label><div className="ops-inline"><select id="ops-business" name="negocio" defaultValue={id}>{listings.map(l=><option value={l.id} key={l.id}>{l.name}</option>)}</select><button className="btn-s" type="submit">Ver</button></div></form></div>;}
export function OpsCard({title,children}:{title?:string;children:ReactNode}){return <article className="ops-card">{title&&<h3>{title}</h3>}{children}</article>;}
export function OpsLink({href,children}:{href:string;children:ReactNode}){return <Link className="btn-s ghost" href={href}>{children}</Link>;}
export function Hidden({name,value}:{name:string;value:string}){return <input type="hidden" name={name} value={value}/>;}
