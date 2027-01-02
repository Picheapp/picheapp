/** Menú del admin para las páginas nuevas (estadísticas, Pichea TV y noticias). */
import { ADMIN_CSV_LINK, ADMIN_TOOL_LINKS } from '../admin-tool-links';

const sections = [
  ['resumen', 'Resumen'], ['estadisticas', 'Estadísticas'], ['tv', 'Pichea TV'], ['ofertas', 'Ofertas'], ['negocios', 'Negocios'], ['duplicados', 'Fichas repetidas'], ['reclamos', 'Reclamos'],
  ['clasificados', 'Clasificados'], ['eventos', 'Eventos'], ['resenas', 'Reseñas'], ['reportes', 'Reportes'], ['usuarios', 'Usuarios'],
  ['reservas', 'Reservas'], ['pagos', 'Pagos'], ['anuncios', 'Anuncios'], ['pedidos', 'Pedidos'], ['push', 'Push'], ['comunidad', 'Moderación y Elite'], ['reclamaciones', 'Reclamaciones'], ['ajustes', 'Configuración'],
].map(([key, label]) => ({
  key,
  label,
  href: key === 'resumen' ? '/admin' : ['estadisticas', 'tv', 'ofertas', 'anuncios', 'push', 'comunidad', 'reclamaciones', 'duplicados'].includes(key) ? `/admin/${key}` : `/admin?tab=${key}`,
}));

export const ADMIN_V3_TABS = [...sections, ...ADMIN_TOOL_LINKS, ADMIN_CSV_LINK];
