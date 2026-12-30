export const marketingProfile = 'pichea-marketing-riwu';

const topics = {
  general: 'Pichea AI Business',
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
