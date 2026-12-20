import Link from 'next/link';
import { T } from '@/components/I18n';
import Icon, { type IconName } from '@/components/Icon';
import type { entryMode } from '@/lib/login-entry';
import './access-mode.css';

export default function AccessHubTileMenu({ mode }: { mode: NonNullable<ReturnType<typeof entryMode>> }) {
 type Shortcut = { href:string; es:string; en:string; icon:IconName };
 const shortcuts: {es:string;en:string;links:Shortcut[]}[] = mode==='usuario' ? [
  {es:'Mi actividad',en:'My activity',links:[{href:'/explorar',es:'Explorar Pichea',en:'Explore Pichea',icon:'grid'},{href:'/recompensas',es:'Recompensas',en:'Rewards',icon:'star'}]},
  {es:'Mi cuenta',en:'My account',links:[{href:'/perfil',es:'Mi perfil',en:'My profile',icon:'user'}]},
 ] : mode==='negocio' ? [
  {es:'Operación',en:'Operations',links:[{href:'/panel',es:'Mi negocio',en:'My business',icon:'grid'},{href:'/panel?tab=reservas',es:'Reservas',en:'Bookings',icon:'check'}]},
  {es:'Promoción',en:'Promotion',links:[{href:'/panel/anuncios',es:'Mis anuncios',en:'My ads',icon:'star'}]},
 ] : mode==='empleado' ? [
  {es:'Turno',en:'Shift',links:[{href:'/panel?tab=reservas',es:'Reservas',en:'Bookings',icon:'grid'},{href:'/panel/checkin',es:'Check-in',en:'Check-in',icon:'check'}]},
  {es:'Mi cuenta',en:'My account',links:[{href:'/perfil',es:'Mi cuenta',en:'My account',icon:'user'}]},
 ] : [
  {es:'Campañas y resultados',en:'Campaigns and results',links:[{href:'/panel/anuncios',es:'Campañas',en:'Campaigns',icon:'star'},{href:'/panel/estadisticas',es:'Estadísticas',en:'Analytics',icon:'sliders'}]},
  {es:'Negocios',en:'Businesses',links:[{href:'/panel',es:'Negocios asignados',en:'Assigned businesses',icon:'grid'}]},
 ];
 const preview = shortcuts.flatMap(group => group.links).slice(0, 2);
 const previewHrefs = new Set(preview.map(link => link.href));
 const tiles = (links: Shortcut[]) => <div className="access-hub-tiles">{links.map(x=><Link key={x.href} href={x.href} prefetch={false}><span className="access-hub-icon" aria-hidden="true"><Icon name={x.icon} size={19} /></span><T es={x.es} en={x.en}/></Link>)}</div>;
 return <nav className="access-hub-shortcuts" aria-label="Secciones del panel">
    <div className="access-hub-shortcut-group access-hub-preview" data-tone="blue">
      <p><T es="Accesos rápidos" en="Quick access" /></p>
      {tiles(preview)}
    </div>
    {shortcuts.map((group,i)=>{
      const remaining = group.links.filter(link => !previewHrefs.has(link.href));
      if (!remaining.length) return null;
      return <details className="access-hub-shortcut-group" data-tone={i===0?"blue":"violet"} key={group.es}>
        <summary><span className="access-hub-icon" aria-hidden="true"><Icon name={i===0?"grid":"user"} size={17} /></span><T es={group.es} en={group.en}/></summary>
        {tiles(remaining)}
      </details>;
    })}
   </nav>;
}
