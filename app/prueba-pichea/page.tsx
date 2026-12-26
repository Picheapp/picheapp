import Link from 'next/link';
import { notFound } from 'next/navigation';
import Icon from '@/components/Icon';
import styles from './release-preview.module.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Versión de prueba — Pichea', robots: { index:false, follow:false } };

const groups = [
  { title:'Sitio y directorio', items:[
    ['Prensa','Cobertura, entrevistas y comunicados con sus enlaces.','/prensa'],
    ['Alquileres','Tarjetas, precios publicados y mapa filtrado.','/explorar/alquileres'],
    ['Restaurantes en Caguas','Guía pública y fichas del municipio.','/guias/restaurantes-caguas'],
    ['Clasificados de autos','Comparación solo si hay suficientes anuncios semejantes.','/clasificados?cat=autos'],
  ] },
  { title:'Herramientas de negocio', items:[
    ['Mi negocio y fichas','Vistas previas compartidas de fichas. Requiere iniciar sesión.','/panel?tab=negocios'],
    ['Operación del restaurante','Salón, menú, cocina, entrega propia, equipo y ofertas.','/panel/restaurante'],
    ['Plano de mesas','Borrador visual por negocio y navegador. No cambia el salón operativo.','/panel/mesas'],
    ['Reserva con marca blanca','Restaurante ficticio, sin pagos ni reservas reales.','/prueba-reservas/patio-borincano'],
    ['Impuestos del negocio','Borrador local del titular y ejemplo de desglose. No cambia cobros.','/panel/impuestos'],
    ['Constructor de Anuncios','Calendario ilustrativo y vista móvil/computadora. No reserva espacios ni cobra.','/constructor-anuncios'],
  ] },
  { title:'Solo Administración', items:[
    ['Fichas de negocios','Tarjetas y acciones de Administración.','/admin?tab=negocios'],
    ['Revisar fichas y fotos','Actualiza la lista y busca fotos o el estado por negocio.','/admin/revisar-fichas'],
    ['Impuestos por negocio','Vista de prueba para administradores.','/admin/impuestos'],
  ] },
] as const;

export default function ReleasePreview() {
  if (process.env.VERCEL_ENV !== 'preview' && !(process.env.NODE_ENV === 'development' && !process.env.VERCEL_ENV)) notFound();
  return <div className={styles.page}>
    <header className={styles.hero}><span>PRUEBA INTEGRADA · SIN PUBLICAR</span><h1>Prueba lo nuevo de Pichea</h1>
      <p>Accesos para revisar las mejoras en móvil o computadora. Prueba reservas y anuncios en sus demos, no en los formularios de negocio conectados.</p></header>
    {groups.map(group=><section key={group.title} className={styles.group}>
      <h2>{group.title}</h2>
      <div className={styles.grid}>{group.items.map(([title,description,url])=><Link key={url} href={url} prefetch={false} className={styles.card}>
        <div><b>{title}</b><p>{description}</p></div><Icon name="chevron" size={17}/>
      </Link>)}</div>
    </section>)}
    <p className={styles.note}>La API de reservas está aislada para pruebas técnicas locales. No hay API pública habilitada ni cobros nuevos.</p>
  </div>;
}
