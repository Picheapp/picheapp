export type DashboardTab = { key: string; label: string; badge?: number; href?: string };
type Definition = readonly [label: string, keys: readonly string[]];

const menus: Record<string, readonly Definition[]> = {
  '/panel': [
    ['Vista general', ['resumen', 'estadisticas', 'ai']],
    ['Negocio y agenda', ['negocios', 'pagina', 'portafolio', 'reservas', 'recursos', 'equipo', 'connect', 'mesas', 'eventos']],
    ['Ventas y finanzas', ['ventas', 'tienda', 'facturas', 'billetera', 'plan']],
    ['Promoción y clientes', ['ofertas', 'cupones', 'anuncios', 'resenas', 'reputacion', 'comunidad', 'clientes', 'recompensas', 'mensajes']],
  ],
  '/admin': [
    ['Vista general', ['resumen', 'estadisticas']],
    ['Contenido y comunidad', ['tv', 'noticias', 'ofertas', 'clasificados', 'eventos', 'comunidad', 'push']],
    ['Directorio y moderación', ['negocios', 'reclamos', 'reclamaciones', 'resenas', 'reportes', 'usuarios', 'importar']],
    ['Operaciones y ventas', ['reservas', 'pagos', 'anuncios', 'pedidos']],
  ],
  '/perfil': [
    ['Mi actividad', ['resumen', 'mensajes', 'notificaciones', 'alertas', 'calendario', 'trip', 'favoritos', 'colecciones', 'comunidad', 'recompensas', 'resenas', 'busquedas']],
    ['Reservas y compras', ['reservas', 'boletos', 'pedidos', 'cupones', 'tareas', 'pagos', 'reclamaciones']],
    ['Vender y negocio', ['anuncios', 'negocio']],
    ['Mi cuenta', ['ajustes', 'contacto', 'ayuda', 'salir']],
  ],
  '/vender': [
    ['Vista general', ['resumen']],
    ['Ventas', ['anuncios', 'mensajes']],
  ],
  '/sistema': [
    ['Estado y configuración', ['resumen', 'conexiones', 'marca', 'ajustes', 'connect']],
    ['Acceso y moderación', ['usuarios', 'roles', 'moderacion']],
    ['Control y respaldo', ['dinero', 'auditoria', 'respaldo']],
  ],
};

export function dashboardTabGroups<T extends DashboardTab>(base: string, tabs: readonly T[]): { label: string; tabs: T[] }[] | null {
  const panel = '/' + base.split('/')[1];
  const rules = menus[panel];
  if (!rules) return null;
  const labels = new Map(rules.map(([label]) => [label, [] as T[]]));
  const byKey = new Map(rules.flatMap(([label, keys]) => keys.map((key) => [key, label] as const)));
  for (const entry of tabs) {
    const label = byKey.get(entry.key) ?? 'Más opciones';
    if (!labels.has(label)) labels.set(label, []);
    labels.get(label)?.push(entry);
  }
  return [...labels].filter(([, group]) => group.length).map(([label, group]) => ({ label, tabs: group }));
}
