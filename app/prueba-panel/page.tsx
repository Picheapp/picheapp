import { notFound } from 'next/navigation';
import { DTabs, Empty, Kpis, PANEL_TABS, Sec } from '@/components/Dash';
import ZohoFrame from '@/components/panel/ZohoFrame';
import { OpsCard } from '@/components/Operations';
import BusinessHome from '@/components/panel/BusinessHome';
import SettingsHub, { SettingsCard } from '@/components/panel/SettingsHub';
import { days } from '@/components/connect/Overview';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Mi negocio de prueba · Pichea' };

// Solo en vista previa: el marco de tablero de Mi negocio con contenido de ejemplo.
export default async function Page({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  if (process.env.VERCEL_ENV === 'production') notFound();
  const { ver } = await searchParams;
  if (ver === 'resumen' || ver === 'config') {
    const ds = days(30), pts = (k: number) => ds.map((day, i) => ({ day, label: day, value: Math.max(0, Math.round(k * (1 + Math.sin(i / 3)) + (i % 5))) }));
    const stats = { ready: true, days: 30, views: pts(6), contacts: pts(2), totalViews: 214, totalContacts: 61, prevViews: 180, prevContacts: 70, visitors: 150, searches: 40, actions: [], queries: [], towns: [], byListing: { a: { views: 160, contacts: 44, searches: 20 }, b: { views: 54, contacts: 17, searches: 9 } } };
    const tab = ver === 'resumen' ? 'resumen' : 'configuracion';
    return <>
      <DTabs base="/panel" tab={tab} tabs={PANEL_TABS} desktopOnly />
      <ZohoFrame base="/panel" tab={tab} tabs={PANEL_TABS} subtitle={tab === 'resumen' ? 'Cómo van tus negocios: visitas, contactos, ventas y lo que espera por ti' : 'Ajusta tu negocio, tu equipo, tus cobros y tus avisos en un solo lugar'}>
        {tab === 'resumen' ? <BusinessHome stats={stats} sales="$1,240.00" salesNote="3 reserva(s) por confirmar" rating="4.8 ★" ratingNote="2 sin responder"
          regions={[{ id: 'a', name: 'Handy Plumbing', town: 'Bayamón' }, { id: 'b', name: 'Pichea Marketing', town: 'San Juan' }] as never}
          listings={[{ id: 'a', name: 'Handy Plumbing', plan: 'pro', pct: 80, missing: [{ key: 'h', label: 'Horarios', href: '#' }, { key: 'f', label: 'Fotos', href: '#' }] }, { id: 'b', name: 'Pichea Marketing', plan: 'free', pct: 100, missing: [] }]}
          todos={[{ label: 'Confirmar reservas', href: '#', n: 3, tone: 'red' }, { label: 'Responder reseñas', href: '#', n: 2, tone: 'amber' }, { label: 'Mejorar tu página y tus fotos con Pichea AI', href: '#', tone: 'violet' }]}
          tools={[{ label: 'Booking Pro', href: '#', note: 'Citas, personal, servicios y cobros', icon: 'cal' }, { label: 'Check-in y cupones', href: '#', note: 'Valida boletos, reservas y cupones', icon: 'qr' }, { label: 'Configuración', href: '#', note: 'Notificaciones, plan, pagos y equipo', icon: 'gear' }]} />
        : <SettingsHub top={<SettingsCard title="Notificaciones" sub="Recibe al momento los mensajes y reservas."><button className="cta">Activar</button></SettingsCard>}
          groups={[{ title: 'Negocio', sub: 'Tu ficha', items: [{ label: 'Mis negocios', note: 'Fichas y estado', href: '#', icon: 'card' }, { label: 'Mi página', note: 'Horarios y fotos', href: '#', icon: 'brush' }] }, { title: 'Plan y cobros', items: [{ label: 'Plan', note: 'Tu plan', href: '#', icon: 'star' }, { label: 'Billetera', note: 'Saldo', href: '#', icon: 'wallet' }] }]} />}
      </ZohoFrame>
    </>;
  }
  return <>
    <DTabs base="/panel" tab="clientes" tabs={PANEL_TABS} desktopOnly />
    <ZohoFrame base="/panel" tab="clientes" tabs={PANEL_TABS} subtitle="Gestiona relaciones y seguimientos">
      <div className="panel form"><label className="field">Negocio<select><option>Pichea Marketing</option></select></label></div>
      <Sec><Kpis items={[{ label: 'Clientes recientes', value: 24 }, { label: 'Seguimientos pendientes', value: 3 }, { label: 'Clientes recurrentes', value: 9 }, { label: 'WhatsApp autorizado', value: 12 }]} /></Sec>
      <Sec title="Clientes">
        <div className="ops-grid">
          <OpsCard><h3>John Mestre</h3><p className="sub">2 reservas · 0 visitas verificadas</p><button className="cta">Guardar cliente</button></OpsCard>
          <OpsCard><h3>Ana López</h3><p className="sub">1 reserva</p><button className="cta">Guardar cliente</button></OpsCard>
        </div>
      </Sec>
      <Sec title="Tabla de ejemplo"><table><thead><tr><th>Cliente</th><th>Etapa</th><th>Último contacto</th></tr></thead><tbody><tr><td>Luis Ortiz</td><td>Nuevo</td><td>27 dic</td></tr><tr><td>Sofía Díaz</td><td>Recurrente</td><td>20 dic</td></tr></tbody></table></Sec>
      <Empty cta={{ href: '/publicar', label: 'Publicar mi negocio' }}>Ejemplo de mensaje vacío.</Empty>
    </ZohoFrame>
  </>;
}
