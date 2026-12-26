// Columna listings.modules: las herramientas que escogió el negocio. Solo se añade (no borra ni cambia datos).
export const AREAS_SCHEMA = `
  alter table public.listings add column if not exists modules text[];
  notify pgrst, 'reload schema';
`;
