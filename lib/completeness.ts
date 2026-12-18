// Qué le falta a un negocio para tener el perfil al 100 %.
export type CompletableListing = {
  id: string;
  photo_url: string | null;
  gallery?: string[] | null;
  about?: string | null;
  hours?: string | null;
  week_hours?: unknown;
  phone?: string | null;
  whatsapp?: string | null;
  website?: string | null;
  instagram?: string | null;
  facebook?: string | null;
  tiktok?: string | null;
  video_url?: string | null;
  videos?: string[] | null;
  services?: unknown[] | null;
  lat?: number | null;
  lng?: number | null;
  google_url?: string | null;
};

export type Step = { key: string; label: string; done: boolean; href: string; weight: number };

export function completeness(l: CompletableListing, extra: { products?: number } = {}): { pct: number; steps: Step[] } {
  const edit = `/panel/editar/${l.id}`;
  const steps: Step[] = [
    { key: 'foto', label: 'Foto principal', done: Boolean(l.photo_url), href: edit, weight: 20 },
    { key: 'galeria', label: '3 fotos o más en la galería', done: (l.gallery?.length || 0) >= 3, href: edit, weight: 10 },
    { key: 'descripcion', label: 'Descripción de 80 letras o más', done: (l.about || '').trim().length >= 80, href: edit, weight: 10 },
    { key: 'horario', label: 'Horario', done: Boolean(l.week_hours) || Boolean((l.hours || '').trim()), href: edit, weight: 10 },
    { key: 'contacto', label: 'Teléfono o WhatsApp', done: Boolean(l.phone || l.whatsapp), href: edit, weight: 10 },
    { key: 'ubicacion', label: 'Ubicación en el mapa (GPS)', done: Boolean(l.lat && l.lng), href: edit, weight: 10 },
    { key: 'menu', label: 'Menú, servicios o productos con precio', done: (l.services?.length || 0) > 0 || (extra.products || 0) > 0, href: '/panel/pagina', weight: 10 },
    { key: 'video', label: 'Video o reel', done: Boolean(l.video_url) || (l.videos?.length || 0) > 0, href: '/panel/pagina', weight: 8 },
    { key: 'redes', label: 'Web o redes sociales', done: Boolean(l.website || l.instagram || l.facebook || l.tiktok), href: '/panel/pagina', weight: 7 },
    { key: 'google', label: 'Enlace a tus reseñas de Google', done: Boolean(l.google_url), href: '/panel/pagina', weight: 5 },
  ];
  const total = steps.reduce((n, s) => n + s.weight, 0);
  const got = steps.filter((s) => s.done).reduce((n, s) => n + s.weight, 0);
  return { pct: Math.round((got / total) * 100), steps };
}
