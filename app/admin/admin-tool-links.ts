/** Direct admin tools shared by the sidebar and mobile dashboard menus. */
export const ADMIN_TOOL_LINKS = [
  { key: 'importer', label: 'Importador de negocios', href: '/admin/importer' },
  { key: 'noticias', label: 'Importar noticias', href: '/admin/noticias' },
  { key: 'social-ai', label: 'Publicador de noticias', href: '/admin/social-ai' },
] as const;

export const ADMIN_CSV_LINK = { key: 'importar', label: 'Importar CSV', href: '/admin?tab=importar' } as const;
