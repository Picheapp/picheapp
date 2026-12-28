import { createHash } from 'node:crypto';
import type { Post } from '@/lib/news';
import { publicUrl } from '@/lib/public-sections';

export const width = 1200;
export const height = 630;
export const articleUrl = (slug: string) => publicUrl('/noticias/' + encodeURIComponent(slug));

// Solo se descargan fotos de los servidores de noticias conocidos, nunca una URL del visitante.
const origins = new Set([
  'https://pichea-noticias-media-pichea-apps-projects.vercel.app',
  'https://pichea-noticias-media.vercel.app',
  'https://upload.wikimedia.org',
  'https://d34w7g4gy10iej.cloudfront.net',
]);

export function photoUrl(value: string | null) {
  if (!value || !/^https:\/\//i.test(value)) return null;
  try {
    const url = new URL(value);
    return url.username || url.password ? null : { url, localPreview: origins.has(url.origin) };
  } catch {
    return null;
  }
}

export function socialImage(post: Post) {
  const photo = photoUrl(post.image_url);
  if (photo && !photo.localPreview) return { url: photo.url.href, alt: post.title };
  const version = createHash('sha256').update(JSON.stringify([post.image_url, post.title, post.topic])).digest('hex').slice(0, 12);
  const url = articleUrl(post.slug) + '/portada.jpg?v=' + version;
  return { url, alt: post.title, width, height, type: 'image/jpeg' };
}
