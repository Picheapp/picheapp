import type { DashboardTab } from '@/components/dashboard-tab-groups';

/** Pestañas de Mi cuenta. Las usan /perfil y las páginas que viven aparte (calendario, alertas, viajes…). */
export const PROFILE_TABS: DashboardTab[] = [
  { key: 'resumen', label: 'Resumen' },
  { key: 'calendario', label: 'Mi calendario', href: '/perfil/calendario' },
  { key: 'trip', label: 'Pichea Trip', href: '/trip' },
  { key: 'alertas', label: 'Alertas inteligentes', href: '/perfil/alertas' },
  { key: 'reclamaciones', label: 'Reclamaciones', href: '/perfil/reclamaciones' },
  { key: 'notificaciones', label: 'Avisos' },
  { key: 'reservas', label: 'Reservas' },
  { key: 'favoritos', label: 'Favoritos' },
  { key: 'colecciones', label: 'Mis lugares', href: '/perfil/colecciones' },
  { key: 'comunidad', label: 'Mi comunidad', href: '/perfil/comunidad' },
  { key: 'recompensas', label: 'Recompensas', href: '/recompensas' },
  { key: 'contacto', label: 'Preferencias de contacto', href: '/perfil/contacto' },
  { key: 'boletos', label: 'Boletos' },
  { key: 'tareas', label: 'Servicios' },
  { key: 'resenas', label: 'Reseñas' },
  { key: 'busquedas', label: 'Búsquedas' },
  { key: 'pagos', label: 'Pagos' },
  { key: 'mensajes', label: 'Mensajes', href: '/mensajes' },
  { key: 'pedidos', label: 'Mis compras y pedidos' },
  { key: 'cupones', label: 'Cupones guardados' },
  { key: 'anuncios', label: 'Mis anuncios del Market', href: '/vender?tab=anuncios' },
  { key: 'negocio', label: 'Mi negocio', href: '/panel' },
  { key: 'ayuda', label: 'Ayuda y soporte', href: '/support' },
  { key: 'ajustes', label: 'Ajustes' },
  { key: 'salir', label: 'Cerrar sesión' },
];

/** Pestañas de Sistema. */
export const systemTabs = (): DashboardTab[] => [
  { key: 'resumen', label: 'Estado' },
  { key: 'conexiones', label: 'Llaves' },
  ...(process.env.PICHEA_CONNECT_ENABLED === '1' ? [{ key: 'connect', label: 'PICHEA Connect', href: '/sistema/connect' }, { key: 'connect-cards', label: 'Tarjetas digitales', href: '/sistema/connect/tarjetas' }] : []),
  { key: 'dinero', label: 'Dinero' },
  { key: 'moderacion', label: 'Moderación' },
  { key: 'usuarios', label: 'Usuarios' },
  { key: 'marca', label: 'Inicio y marca' },
  { key: 'respaldo', label: 'Respaldo' },
  { key: 'roles', label: 'Roles' },
  { key: 'privacidad', label: 'Privacidad', href: '/sistema/privacidad' },
  { key: 'ajustes', label: 'Ajustes' },
  { key: 'auditoria', label: 'Auditoría' },
];
