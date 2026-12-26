import Link from 'next/link';
import type { IconName } from '@/components/Icon';
import Icon from '@/components/Icon';
import { Sec } from '@/components/Dash';
import { db, requireSession } from '@/lib/auth';
import { myListings } from '@/lib/panel';
import { selectedRestaurant, storeOrdersHref } from '@/lib/restaurant-ops';
import { redirect } from 'next/navigation';
import { sectionsFor } from '@/lib/fsm-data';
import PanelShell from '../PanelShell';
import styles from './restaurante.module.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Operación del restaurante — Pichea', robots: { index: false, follow: false } };

export default async function RestaurantOps({searchParams}: {searchParams: Promise<{negocio?:string}>}) {
  const s = await requireSession('/panel/restaurante');
  const sp = await searchParams;
  const listings = await myListings(s);
  // Un proveedor de servicio (plomero, limpieza, aire…) no tiene salón ni cocina: va a su panel de servicio en campo.
  const sections = await sectionsFor(s);
  if (!sections.restaurant) redirect(sections.fieldService ? `/panel/servicio${sp.negocio ? `?negocio=${encodeURIComponent(sp.negocio)}` : ''}` : '/panel/areas');
  const l = selectedRestaurant(listings, sp.negocio);
  const c = db();
  const counters = c && l ? await Promise.all(['pending','confirmed','ready'].map(async (status) => {
    const {count,error} = await c.from('orders').select('id',{count:'exact',head:true}).eq('listing_id',l.id).eq('status',status);
    return error ? null : count;
  })) : [null,null,null];

  const id = l ? encodeURIComponent(l.id) : '';
  const tools: { label: string; detail: string; href: string; icon: IconName }[] = [
    {label:'Salón y mesas', detail:'Administra mesas y grupos del restaurante.', href:`/panel/mesas?negocio=${id}`,icon:'grid'},
    {label:'Menú y productos', detail:'Edita precios y fotos. El catálogo aparece en tu ficha pública.', href:`/panel/tienda?negocio=${id}`,icon:'bag'},
    {label:'Cocina', detail:'Recibe, confirma y marca los pedidos como listos.', href:storeOrdersHref(l?.id),icon:'check'},
    {label:'Entrega propia', detail:'Separa los pedidos de entrega de los que se recogen. Tu negocio organiza el reparto.', href:storeOrdersHref(l?.id,'delivery'),icon:'route'},
    {label:'Equipo', detail:'Maneja quién tiene acceso a operar el negocio.', href:'/panel/equipo',icon:'user'},
    {label:'Ofertas', detail:'Gestiona promociones en el flujo de ofertas de Pichea.', href:'/panel/ofertas',icon:'star'},
  ];

  return <PanelShell se={s} tab="restaurante" subtitle="Pedidos, salón y equipo desde un solo lugar" empty={!l}>
    {l && <>
      <Sec>
        <div className={styles.hero}>
          <div>
            <span>OPERACIÓN DEL RESTAURANTE</span>
            <h1>{l.name}</h1>
            <p>Accesos al salón, menú y pedidos de tu negocio.</p>
          </div>
          {listings.length > 1 && <form action="/panel/restaurante" method="get" className={styles.select}>
            <label htmlFor="restaurant-location">Negocio</label>
            <select id="restaurant-location" name="negocio" defaultValue={l.id}>{listings.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select>
            <button type="submit" className="btn-s ghost">Cambiar</button>
          </form>}
        </div>
      </Sec>
      <Sec title="Pedidos de este negocio">
        <div className={styles.metrics}>
          {['Por confirmar','En preparación','Listos'].map((label,i)=><Link key={label} href={storeOrdersHref(l.id)}><small>{label}</small><b>{counters[i] == null ? '—' : counters[i]!.toLocaleString('es-PR')}</b></Link>)}
        </div>
      </Sec>
      <Sec title="Operación" last>
        <nav className={styles.tools} aria-label="Áreas del restaurante">
          {tools.map(t=><Link key={t.label} href={t.href} prefetch={false} className={styles.card}>
            <span className={styles.icon}><Icon name={t.icon} size={19}/></span><div><b>{t.label}</b><p>{t.detail}</p></div><Icon name="chevron" size={16}/>
          </Link>)}
        </nav>
      </Sec>
    </>}
  </PanelShell>;
}
