import 'server-only';
import { db } from '@/lib/auth';
import { cleanColor, imageInfo, type Brand } from '@/lib/connect-brand';

const BUCKET = 'listing-photos', FOLDER = 'connect-brand/';
export type BrandRow = Brand & { allowed: boolean };
export type WalletBrand = { color: string; logoBg: string | null; logo: BrandImage; photo: BrandImage | null };
export type BrandImage = { uri: string; width: number; height: number };

// Sin tabla, sin permiso o con un error se usa el diseño básico: la tarjeta nunca deja de abrir por la marca.
export async function readBrand(listingId: string): Promise<BrandRow | null> {
  const c = db();
  if (!c) return null;
  const { data, error } = await c.from('connect_brands').select('allowed,color,logo_bg,strip_mode,logo_path,photo_path').eq('listing_id', listingId).maybeSingle();
  if (error || !data) return null;
  return { ...data, color: cleanColor(data.color) ?? '#111111', logo_bg: cleanColor(data.logo_bg), strip_mode: data.strip_mode === 'photo' ? 'photo' : 'logo' } as BrandRow;
}
export function brandUrl(path: string | null) {
  const c = db();
  return c && path?.startsWith(FOLDER) ? c.storage.from(BUCKET).getPublicUrl(path).data.publicUrl : null;
}
export async function loadImage(path: string | null): Promise<BrandImage | null> {
  const c = db();
  if (!c || !path?.startsWith(FOLDER)) return null;
  const { data } = await c.storage.from(BUCKET).download(path);
  if (!data) return null;
  const bytes = new Uint8Array(await data.arrayBuffer()), info = imageInfo(bytes);
  return info && { uri: 'data:' + info.type + ';base64,' + Buffer.from(bytes).toString('base64'), width: info.width, height: info.height };
}
export async function walletBrand(listingId: string): Promise<WalletBrand | null> {
  try {
    const b = await readBrand(listingId);
    if (!b?.allowed) return null;
    const [logo, photo] = await Promise.all([loadImage(b.logo_path), b.strip_mode === 'photo' ? loadImage(b.photo_path) : null]);
    return logo && { color: b.color, logoBg: b.logo_bg, logo, photo };
  } catch (error) {
    console.error('Connect brand failed', error);
    return null;
  }
}
// Devuelve null si no se subió nada y false si el archivo no sirve.
export async function storeBrandImage(file: FormDataEntryValue | null, listingId: string, max: number): Promise<string | null | false> {
  if (!file || typeof file === 'string' || file.size === 0) return null;
  const c = db();
  if (!c || file.size > max) return false;
  const bytes = new Uint8Array(await file.arrayBuffer()), info = imageInfo(bytes);
  if (!info) return false;
  const path = FOLDER + listingId.replace(/[^a-z0-9-]/gi, '_') + '/' + crypto.randomUUID() + (info.type === 'image/png' ? '.png' : '.jpg');
  const { error } = await c.storage.from(BUCKET).upload(path, bytes, { contentType: info.type });
  return error ? false : path;
}
export async function removeBrandImages(paths: (string | null)[]) {
  const mine = paths.filter((p): p is string => !!p?.startsWith(FOLDER));
  if (mine.length) await db()?.storage.from(BUCKET).remove(mine);
}
