export const FEATURES = [
  { slug: 'wifi', icon: '📶', label: 'Wi-Fi' },
  { slug: 'parking', icon: '🅿️', label: 'Estacionamiento' },
  { slug: 'ac', icon: '❄️', label: 'Aire acondicionado' },
  { slug: 'accesible', icon: '♿', label: 'Accesible' },
  { slug: 'mascotas', icon: '🐶', label: 'Mascotas' },
  { slug: 'ninos', icon: '🧒', label: 'Para niños' },
  { slug: 'delivery', icon: '🛵', label: 'Delivery' },
  { slug: 'pickup', icon: '🥡', label: 'Para llevar' },
  { slug: 'terraza', icon: '🌴', label: 'Terraza' },
  { slug: 'musica', icon: '🎶', label: 'Música en vivo' },
  { slug: 'bar', icon: '🍹', label: 'Bar' },
  { slug: 'ath', icon: '📱', label: 'ATH Móvil' },
  { slug: 'tarjeta', icon: '💳', label: 'Tarjetas' },
  { slug: 'reservas', icon: '📅', label: 'Reservaciones' },
  { slug: 'grupos', icon: '👥', label: 'Grupos' },
  { slug: 'bilingue', icon: '🗣️', label: 'English spoken' },
];
export const feat = (slug: string) => FEATURES.find((f) => f.slug === slug);
