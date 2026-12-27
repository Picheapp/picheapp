import { notFound } from 'next/navigation';
import { DTabs, Empty, Kpis, PANEL_TABS, Sec } from '@/components/Dash';
import ZohoFrame from '@/components/panel/ZohoFrame';
import { OpsCard } from '@/components/Operations';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Mi negocio de prueba · Pichea' };

// Solo en vista previa: el marco de tablero de Mi negocio con contenido de ejemplo.
export default function Page() {
  if (process.env.VERCEL_ENV === 'production') notFound();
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
