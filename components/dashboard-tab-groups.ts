export type DashboardTab = { key: string; label: string; badge?: number; href?: string };
type Definition = readonly [label: string, keys: readonly string[]];

const menus: Record<string, readonly Definition[]> = {
  '/panel': [
    ['Vista general', ['resumen', 'clientes', 'estadisticas', 'ai', 'areas']],
    ['Negocio y agenda', ['negocios', 'pagina', 'portafolio', 'reservas', 'recursos', 'equipo', 'connect', 'servicio', 'restaurante', 'mesas', 'eventos']],
    ['Ventas y finanzas', ['ventas', 'tienda', 'facturas', 'impuestos', 'billetera', 'plan']],
    ['Promoción y clientes', ['ofertas', 'cupones', 'anuncios', 'resenas', 'reputacion', 'comunidad', 'recompensas', 'mensajes']],
    ['Configuración', ['configuracion']],
  ],
  '/admin': [
    ['Vista general', ['resumen', 'estadisticas']],
    ['Importación y noticias', ['importer', 'noticias', 'social-ai']],
    ['Contenido y comunidad', ['tv', 'ofertas', 'clasificados', 'eventos', 'comunidad', 'push']],
    ['Directorio y moderación', ['negocios', 'reclamos', 'reclamaciones', 'resenas', 'reportes', 'usuarios', 'importar']],
    ['Operaciones y ventas', ['connect', 'reservas', 'pagos', 'anuncios', 'pedidos']],
    ['Configuración', ['ajustes']],
  ],
  '/perfil': [
    ['Mi actividad', ['resumen', 'calendario']],
    ['Reservas y compras', ['reservas', 'boletos', 'pedidos', 'cupones', 'tareas', 'pagos', 'reclamaciones']],
    ['Más actividad', ['mensajes', 'notificaciones', 'alertas', 'trip', 'favoritos', 'colecciones', 'comunidad', 'recompensas', 'resenas', 'busquedas']],
    ['Vender y negocio', ['anuncios', 'negocio']],
    ['Mi cuenta', ['ajustes', 'contacto', 'ayuda', 'salir']],
  ],
  '/vender': [
    ['Vista general', ['resumen']],
    ['Ventas', ['anuncios', 'mensajes']],
    ['Configuración', ['ajustes']],
  ],
  '/sistema': [
    ['Estado y configuración', ['resumen', 'conexiones', 'marca', 'ajustes', 'connect', 'connect-cards']],
    ['Acceso y moderación', ['usuarios', 'roles', 'moderacion', 'privacidad']],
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
