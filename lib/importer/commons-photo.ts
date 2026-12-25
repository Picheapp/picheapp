import { createHash } from 'node:crypto';
import { load } from 'cheerio';

const HOST = 'commons.wikimedia.org';
const MIME = new Set(['image/jpeg','image/png','image/webp']);
const licenses = new Map([
  ['https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0'],
  ['https://creativecommons.org/licenses/by-sa/4.0/', 'CC BY-SA 4.0'],
  ['https://creativecommons.org/publicdomain/zero/1.0/', 'CC0 1.0'],
]);
type Field = { value?: string };
type FileInfo = { url?: string; thumburl?: string; descriptionurl?: string; mime?: string; size?: number; sha1?: string; extmetadata?: Record<string, Field> };
export type CommonsPhoto = { source: string; original: string; thumbnail: string; author: string; license: string; licenseUrl: string; revision: string };

export function commonsTitle(input: unknown) {
  if (typeof input !== 'string' || input.length > 700) return null;
  try {
    const url = new URL(input.trim());
    if (url.protocol !== 'https:' || url.hostname !== HOST || url.port || url.username || url.password || url.search) return null;
    const title = decodeURIComponent(url.pathname.slice('/wiki/'.length));
    return url.pathname.startsWith('/wiki/') && /^File:[^/\\<>\p{Cc}]{1,250}\.(?:jpe?g|png|webp)$/iu.test(title) ? title : null;
  } catch { return null; }
}

function mediaUrl(value?: string) {
  try {
    const u = new URL(value ?? '');
    return u.protocol === 'https:' && u.hostname === 'upload.wikimedia.org' && !u.port && !u.username && !u.password && !u.search && !u.hash &&
      u.pathname.startsWith('/wikipedia/commons/') ? u.href : null;
  } catch { return null; }
}

export function verifiedCommonsPhoto(info: FileInfo): CommonsPhoto | null {
  const meta = info.extmetadata;
  const source = info.descriptionurl;
  if (!meta || !source || !commonsTitle(source) || !info.mime || !MIME.has(info.mime) || !info.size || info.size > 5 * 1024 * 1024) return null;
  const original = mediaUrl(info.url);
  const thumbnail = mediaUrl(info.thumburl);
  const licenseUrl = meta.LicenseUrl?.value?.trim().replace(/^http:\/\//i, 'https://');
  const license = licenseUrl && licenses.get(licenseUrl);
  if (!original || !thumbnail || !license || !licenseUrl || meta.Restrictions?.value?.trim()) return null;
  const $ = load(meta.Artist?.value || '');
  $('script,style').remove();
  const author = $('body').text().replace(/\s+/g, ' ').trim();
  if (!author || author.length > 200 || /^(unknown(?: author)?|desconocido|anonymous|anónimo|n\/?a)$/i.test(author)) return null;
  const sha1 = info.sha1;
  if (!sha1 || !/^[a-f0-9]{40}$/i.test(sha1)) return null;
  const revision = createHash('sha256').update(JSON.stringify([sha1.toLowerCase(),source,original,author,licenseUrl])).digest('hex');
  return { source, original, thumbnail, author, license, licenseUrl, revision };
}

export async function getCommonsPhoto(input: unknown): Promise<CommonsPhoto | null> {
  const title = commonsTitle(input);
  if (!title) return null;
  const q = new URL('https://commons.wikimedia.org/w/api.php');
  q.search = new URLSearchParams({ action:'query', format:'json', formatversion:'2', prop:'imageinfo',
    iiprop:'url|size|mime|sha1|extmetadata', iiurlwidth:'640', iilimit:'1',
    iiextmetadatafilter:'Artist|LicenseUrl|Restrictions', titles:title }).toString();
  const response = await fetch(q, { redirect:'error', cache:'no-store', signal:AbortSignal.timeout(7_000),
    headers:{ 'User-Agent':'PicheaDirectoryBot/1.0 (https://picheapp.com)', Accept:'application/json' } });
  if (!response.ok) throw new Error('No se pudo consultar Wikimedia Commons.');
  const body = await response.json() as { query?: { pages?: Array<{ imageinfo?: FileInfo[] }> } };
  const info = body.query?.pages?.[0]?.imageinfo?.[0];
  return info ? verifiedCommonsPhoto(info) : null;
}

function imageFormat(type: string, b: Uint8Array): string | null {
  if (type === 'image/jpeg' && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (type === 'image/png' && [137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v)) return 'png';
  if (type === 'image/webp' && Buffer.from(b.subarray(0,4)).toString() === 'RIFF' && Buffer.from(b.subarray(8,12)).toString() === 'WEBP') return 'webp';
  return null;
}

export async function downloadCommonsPhoto(photo: CommonsPhoto) {
  const original = mediaUrl(photo.original);
  if (!original) throw new Error('Dominio de foto no admitido.');
  const result = await fetch(original, { redirect:'error', cache:'no-store', signal:AbortSignal.timeout(10_000),
    headers:{ 'User-Agent':'PicheaDirectoryBot/1.0 (https://picheapp.com)', Accept:'image/jpeg,image/png,image/webp' } });
  const type = result.headers.get('content-type')?.split(';')[0] || '';
  const max = 5 * 1024 * 1024;
  if (!result.ok || !result.body || !MIME.has(type) || Number(result.headers.get('content-length')) > max) throw new Error('Foto no admitida.');
  const reader = result.body.getReader();
  let len = 0;
  const chunks = [];
  try {
    for (;;) {
      const {value,done} = await reader.read();
      if (done) break;
      len += value.byteLength;
      if (len > max) throw new Error('La foto pesa demasiado.');
      chunks.push(value);
    }
  } finally { await reader.cancel().catch(()=>{}); }
  const bytes = Buffer.concat(chunks);
  const ext = imageFormat(type, bytes);
  const downloadedSha1 = createHash('sha1').update(bytes).digest('hex');
  const revision = createHash('sha256').update(JSON.stringify([downloadedSha1,photo.source,photo.original,photo.author,photo.licenseUrl])).digest('hex');
  if (revision !== photo.revision) throw new Error('El archivo cambió durante la verificación.');
  if (!ext) throw new Error('La foto no coincide con el formato anunciado.');
  return { type, bytes, ext };
}
