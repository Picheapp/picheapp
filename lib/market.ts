export const CLASSIFIED_CATS = [
  { slug: 'autos', ic: 'car', label: 'Autos', ab: 'AU', bg: '#E0F4FA', fg: '#0F6E8C' },
  { slug: 'bienes-raices', ic: 'home', label: 'Bienes raíces', ab: 'BR', bg: '#E3EEF8', fg: '#102D4B' },
  { slug: 'alquiler', ic: 'key', label: 'Alquiler', ab: 'AL', bg: '#E4F2E7', fg: '#1E6B3E' },
  { slug: 'electronicos', ic: 'monitor', label: 'Electrónicos', ab: 'EL', bg: '#ECEFF3', fg: '#2D3748' },
  { slug: 'hogar', ic: 'sparkles', label: 'Hogar', ab: 'HO', bg: '#FFF4D6', fg: '#8A5A00' },
  { slug: 'ropa', ic: 'scissors', label: 'Ropa', ab: 'RO', bg: '#FCE7F3', fg: '#9D174D' },
  { slug: 'empleos', ic: 'briefcase', label: 'Empleos', ab: 'JOB', bg: '#FDE8D8', fg: '#9A3412' },
  { slug: 'botes', ic: 'anchor', label: 'Botes', ab: 'BO', bg: '#E0F4FA', fg: '#0F6E8C' },
  { slug: 'mascotas', ic: 'leaf', label: 'Mascotas', ab: 'MA', bg: '#F1E8FD', fg: '#6B21A8' },
  { slug: 'articulos', ic: 'grid', label: 'Otros', ab: '+', bg: '#ECEFF3', fg: '#2D3748' },
];

export const TASK_CATS = [
  { slug: 'limpieza', label: 'Limpieza' },
  { slug: 'lavado-a-presion', label: 'Lavado a presión' },
  { slug: 'mudanza', label: 'Mudanza' },
  { slug: 'handyman', label: 'Handyman / arreglos' },
  { slug: 'electricista', label: 'Electricista' },
  { slug: 'plomero', label: 'Plomero' },
  { slug: 'aire-acondicionado', label: 'Aire acondicionado' },
  { slug: 'jardineria', label: 'Jardinería' },
  { slug: 'pintura', label: 'Pintura' },
  { slug: 'mecanico', label: 'Mecánico' },
  { slug: 'clases', label: 'Clases / tutorías' },
  { slug: 'eventos', label: 'Eventos / DJ / fotos' },
  { slug: 'digital', label: 'Diseño / marketing / web' },
  { slug: 'otros', label: 'Otros' },
];

export function ccat(slug: string) {
  return CLASSIFIED_CATS.find((c) => c.slug === slug) || CLASSIFIED_CATS[CLASSIFIED_CATS.length - 1];
}
export function tcat(slug: string) {
  return TASK_CATS.find((c) => c.slug === slug)?.label || 'Otros';
}
