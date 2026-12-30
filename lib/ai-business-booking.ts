export const marketingProfile = 'pichea-marketing-riwu';

const topics = {
  general: 'Pichea AI Business',
  llamada: 'Llamada gratis',
  superpack: 'Super Pack Marketing',
  mercadeo: 'AI Marketing',
  ads: 'Ads · Google y Meta',
  office: 'Virtual Office',
  administracion: 'Administración y automatización',
  vision: 'AI Vision · Mesa Vision',
  commerce: 'AI Commerce · Digital Cards y web',
  comando: 'Command Center',
  academy: 'AI Academy · Clases de IA',
};

export type BusinessTopic = keyof typeof topics;

export function businessTopic(listingId: string, value: unknown) {
  if (listingId !== marketingProfile || typeof value !== 'string' ||
      !Object.prototype.hasOwnProperty.call(topics, value)) return null;
  const id = value as BusinessTopic;
  return { id, name: topics[id] };
}

export function businessBookingPath(topic: BusinessTopic) {
  return `/negocio/${marketingProfile}?ai=${topic}#informacion`;
}

/** Lo que se puede escoger al reservar con Pichea Marketing. */
export const topicCards: { id: BusinessTopic; note: string; price?: string; image?: string }[] = [
  { id: 'llamada', note: 'Cuéntanos de tu negocio y te orientamos', price: 'Gratis' },
  { id: 'superpack', note: 'Página web, contenido, video, Google y anuncios', price: '$499', image: 'portada' },
  { id: 'mercadeo', note: 'Contenido, videos y publicaciones', image: 'mercadeo' },
  { id: 'ads', note: 'Anuncios en Google, Instagram y Facebook', image: 'ads' },
  { id: 'office', note: 'Asistentes que atienden mensajes y citas', image: 'office' },
  { id: 'commerce', note: 'Digital Cards, páginas web y tiendas', image: 'commerce' },
  { id: 'administracion', note: 'Conecta formularios, cotizaciones y tareas', image: 'administracion' },
  { id: 'comando', note: 'Ventas, campañas y tareas en un panel', image: 'comando' },
  { id: 'vision', note: 'Cámaras que miden la ocupación de tus mesas', image: 'vision' },
  { id: 'academy', note: 'Clases y talleres para tu equipo', image: 'academy' },
];
export const topicName = (id: BusinessTopic) => topics[id];

/** Precio de lo escogido. undefined = usa el precio normal de la ficha. */
export function topicAmount(id: BusinessTopic | '' | undefined): number | null | undefined {
  return id === 'llamada' ? null : id === 'superpack' ? 499 : undefined;
}
