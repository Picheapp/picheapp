import Link from 'next/link';
import SubShell from '@/components/panel/SubShell';
import Icon from '@/components/Icon';
import { db, requireSession } from '@/lib/auth';
import { manageableIds } from '@/lib/team';
import { brandedBookingPath } from '@/lib/branded-booking';
import { businessTrialAccess, businessTrialEnabled } from '@/lib/business-trial';
import s from '@/app/prueba-pichea/release-preview.module.css';

export const dynamic = 'force-dynamic';
export const metadata = { title:'Prueba gratis para negocios — Pichea', robots:{index:false,follow:false} };

const tools = [
  ['Plano de mesas','Prueba mesas, barra y booths. El borrador no cambia el salón operativo.','/panel/mesas'],
  ['Marca blanca','Prueba cómo se vería una reserva con la marca de un restaurante. Usa datos ficticios.','/prueba-reservas/patio-borincano'],
  ['Constructor de Anuncios','Prueba ubicación, calendario y tamaño de imagen. No compras ni reservas espacios.','/constructor-anuncios'],
  ['Impuestos','Si eres titular, prueba el desglose por ficha. No se aplica a tus cobros ni pedidos.','/panel/impuestos'],
  ['Operación del restaurante','Accesos al menú, cocina, entrega propia, equipo y ofertas que ya administra tu negocio.','/panel/restaurante'],
] as const;

export default async function BusinessTrialPage(){
  const se=await requireSession('/panel/prueba-negocios');
  const enabled=await businessTrialEnabled();
  if(!enabled || !(await businessTrialAccess(se))) return <SubShell base="/panel" tab="resumen" title="Prueba para negocios" back="/panel">
    <section className="section"><p>{enabled?'La prueba está disponible para cuentas que administran una ficha publicada.':'La prueba para negocios no está disponible ahora mismo.'}</p><Link className="btn-s ghost" href="/panel?tab=negocios">Ir a mis negocios</Link></section></SubShell>;
  const ids=await manageableIds(se);
  const c=db();
  const ready=ids.length && c ? await c.from('listings').select('id,name').in('id',ids).eq('status','approved').eq('bookable',true).order('name') : null;
  const brandedListings=ready?.data||[];
  return <SubShell base="/panel" tab="resumen" title="Prueba gratis las herramientas" subtitle="No necesitas tarjeta. No se crea una suscripción ni se te cobra al terminar la prueba." back="/panel"><div className={s.page}>
    <nav className={s.grid} aria-label="Herramientas de prueba">{tools.map(([title,detail,href])=><Link key={href} href={href} prefetch={false} className={s.card}>
      <div><b>{title}</b><p>{detail}</p></div><Icon name="chevron" size={17}/>
    </Link>)}</nav>
    <section className={s.group}>
      <h2>Enlace real de reservas</h2>
      <p>Compártelo con clientes. Las solicitudes llegan al panel del negocio, con los ajustes de reservas que ya tiene.</p>
      {brandedListings.length ? <div className={s.grid}>{brandedListings.map(l=><Link className={s.card} prefetch={false} key={l.id} href={brandedBookingPath(l.id)}>
        <div><b>{l.name}</b><p>Abrir enlace de reservas reales</p></div><Icon name="chevron" size={17}/>
      </Link>)}</div> : <p className={s.note}>Activa «Acepta reservas en la app» en una ficha publicada para tener su enlace de reservas reales.</p>}
    </section>
    <p className={s.note}>La API para integraciones sigue en pruebas técnicas locales. Las operaciones reales de tu panel funcionan aparte de los demos.</p>
  </div></SubShell>;
}
