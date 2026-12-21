import Link from 'next/link';
import TopBar from '@/components/TopBar';
import Icon from '@/components/Icon';
import { requireSession } from '@/lib/auth';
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
  if(!enabled || !(await businessTrialAccess(se))) return <><TopBar title="Prueba para negocios" back="/panel"/>
    <section className="section"><p>{enabled?'La prueba está disponible para cuentas que administran una ficha publicada.':'La prueba para negocios no está disponible ahora mismo.'}</p><Link className="btn-s ghost" href="/panel?tab=negocios">Ir a mis negocios</Link></section></>;
  return <div className={s.page}>
    <header className={s.hero}><span>TRIAL PARA NEGOCIOS</span><h1>Prueba gratis las herramientas de Pichea</h1>
      <p>No necesitas tarjeta. No se crea una suscripción ni se te cobra al terminar la prueba.</p></header>
    <nav className={s.grid} aria-label="Herramientas de prueba">{tools.map(([title,detail,href])=><Link key={href} href={href} prefetch={false} className={s.card}>
      <div><b>{title}</b><p>{detail}</p></div><Icon name="chevron" size={17}/>
    </Link>)}</nav>
    <p className={s.note}>La API para integraciones sigue en pruebas técnicas locales. Las operaciones reales de tu panel funcionan aparte de los demos.</p>
  </div>;
}
