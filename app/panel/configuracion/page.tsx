import PanelShell from '../PanelShell';
import PushToggle from '@/components/PushToggle';
import SettingsHub, { SettingsCard, type SettingsItem } from '@/components/panel/SettingsHub';
import { PANEL_TABS } from '@/components/Dash';
import { requireSession } from '@/lib/auth';
import { filterTabsByAreas } from '@/lib/business-areas';
import { sectionsFor } from '@/lib/fsm-data';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Configuración del negocio — Pichea' };

export default async function Configuracion() {
  const se = await requireSession('/panel/configuracion');
  const tabs = filterTabsByAreas(PANEL_TABS, await sectionsFor(se));
  const has = (k: string) => tabs.some((t) => t.key === k);
  const only = (items: (SettingsItem | false)[]) => items.filter(Boolean) as SettingsItem[];
  return (
    <PanelShell se={se} tab="configuracion" subtitle="Ajusta tu negocio, tu equipo, tus cobros y tus avisos en un solo lugar">
      <SettingsHub
        top={<SettingsCard title="Notificaciones" sub="Recibe al momento los mensajes, reservas, pedidos y ofertas en este aparato."><PushToggle /></SettingsCard>}
        groups={[
          { title: 'Negocio', sub: 'Tu ficha y lo que ve el cliente', items: only([
            { label: 'Mis negocios', note: 'Fichas, estado y visibilidad', href: '/panel?tab=negocios', icon: 'card' },
            { label: 'Mi página', note: 'Horarios, contacto, fotos y redes', href: '/panel/pagina', icon: 'brush' },
            has('portafolio') && { label: 'Portafolio', note: 'Trabajos y fotos destacadas', href: '/panel/portafolio', icon: 'chart' },
            { label: 'Herramientas del negocio', note: 'Escoge qué áreas usa tu negocio', href: '/panel/areas', icon: 'gear' },
          ]) },
          { title: 'Equipo y acceso', sub: 'Quién te ayuda a manejar el negocio', items: only([
            has('equipo') && { label: 'Equipo', note: 'Invita personas y define qué pueden ver', href: '/panel/equipo', icon: 'team' },
            has('recursos') && { label: 'Recursos', note: 'Salones, equipos y espacios reservables', href: '/panel/recursos', icon: 'tap' },
          ]) },
          { title: 'Reservas y agenda', sub: 'Cómo te reservan los clientes', items: only([
            { label: 'Booking Pro', note: 'Servicios, horarios del personal y cobros', href: '/panel/agenda', icon: 'cal' },
            { label: 'Reservas y calendario', note: 'Confirmar reservas y sincronizar con Google o Airbnb', href: '/panel?tab=reservas', icon: 'inbox' },
            { label: 'Check-in y cupones', note: 'Valida códigos en la puerta', href: '/panel/checkin', icon: 'qr' },
          ]) },
          { title: 'Plan y cobros', sub: 'Lo que pagas y lo que cobras', items: only([
            { label: 'Plan', note: 'Tu plan, renovación y beneficios', href: '/panel?tab=plan', icon: 'star' },
            { label: 'Billetera', note: 'Saldo, pagos y retiros', href: '/panel?tab=billetera', icon: 'wallet' },
            has('facturas') && { label: 'Facturas', note: 'Datos de facturación y facturas', href: '/panel/facturas', icon: 'receipt' },
            has('impuestos') && { label: 'Impuestos', note: 'IVU y reportes del negocio', href: '/panel/impuestos', icon: 'chart' },
          ]) },
          { title: 'Marca y tarjetas', sub: 'Cómo se ve tu negocio fuera de Pichea', items: only([
            has('connect') && { label: 'Digital Business Cards', note: 'Marca, colores y tarjetas del equipo', href: '/panel/connect?paso=marca', icon: 'brush' },
            has('connect') && { label: 'Tarjetas del equipo', note: 'Crea y edita las tarjetas de tu gente', href: '/panel/connect?paso=tarjeta', icon: 'card' },
            { label: 'Pichea AI', note: 'Mejora tu página y tus fotos', href: '/panel/ai', icon: 'spark' },
          ]) },
        ]}
      />
    </PanelShell>
  );
}
