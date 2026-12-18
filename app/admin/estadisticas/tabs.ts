/** Menú del admin para las páginas nuevas (estadísticas, Pichea TV y noticias). */
export const ADMIN_V3_TABS = [
  ['resumen', 'Resumen'], ['estadisticas', 'Estadísticas'], ['tv', 'Pichea TV'], ['noticias', 'Noticias'], ['ofertas', 'Ofertas'], ['negocios', 'Negocios'], ['reclamos', 'Reclamos'],
  ['clasificados', 'Clasificados'], ['eventos', 'Eventos'], ['resenas', 'Reseñas'], ['reportes', 'Reportes'], ['usuarios', 'Usuarios'],
  ['reservas', 'Reservas'], ['pagos', 'Pagos'], ['anuncios', 'Anuncios'], ['pedidos', 'Pedidos'], ['importar', 'Importar'], ['push', 'Push'],
].map(([key, label]) => ({
  key,
  label,
  href: key === 'resumen' ? '/admin' : ['estadisticas', 'tv', 'noticias', 'ofertas', 'anuncios', 'push'].includes(key) ? `/admin/${key}` : `/admin?tab=${key}`,
}));
