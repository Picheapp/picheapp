import 'server-only';
import { db } from '@/lib/auth';
import { cleanColor, imageInfo } from '@/lib/connect-brand';
import { Rule } from './core';

const slots = ['logo', 'avatar', 'cover'] as const;
type Slot = typeof slots[number];
type BookingBrand = { color: string } & Record<Slot, string | null>;
const bucket = 'listing-photos';
const folder = (shop: string) => 'booking-brand/' + Buffer.from(shop).toString('base64url') + '/';
function pathOf(shop: string, value: unknown) {
  const prefix = folder(shop);
  return typeof value === 'string' && value.startsWith(prefix)
    && /^[a-f0-9-]{36}\.(png|jpg)$/.test(value.slice(prefix.length)) ? value : null;
}
function parse(shop: string, value: unknown): BookingBrand | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>, color = cleanColor(v.color);
  return color ? { color, logo: pathOf(shop,v.logo), avatar: pathOf(shop,v.avatar), cover: pathOf(shop,v.cover) } : null;
}
export function agendaBrand(shop: string, value: unknown): BookingBrand | null {
  const brand = parse(shop, value);
  if (!brand) return null;
  const files = db()?.storage.from(bucket);
  for (const slot of slots) {
    const path = brand[slot];
    brand[slot] = path && files ? files.getPublicUrl(path).data.publicUrl : null;
  }
  return brand;
}
export async function removeAgendaBrandFiles(shop: string, values: string[]) {
  const paths = values.map(v => pathOf(shop,v)).filter((v): v is string => v !== null);
  if (paths.length) await db()?.storage.from(bucket).remove(paths);
}
export async function uploadAgendaBrand(shop: string, form: FormData, previous: unknown) {
  const color = cleanColor(form.get('brandColor')), files = db()?.storage.from(bucket);
  if (!color || !files) throw new Rule('Escoge un color de marca válido.');
  const prior = parse(shop,previous);
  const brand: BookingBrand = { color, logo: prior?.logo ?? null, avatar: prior?.avatar ?? null, cover: prior?.cover ?? null };
  const old: string[] = [], fresh: string[] = [];
  const pending: Array<{ slot: Slot; path: string; bytes: Uint8Array; type: string }> = [];
  for (const slot of slots) {
    const file = form.get(slot);
    if (file && typeof file !== 'string' && file.size) {
      if (file.size > 1_000_000) throw new Rule('Cada imagen puede pesar hasta 1 MB.');
      const bytes = new Uint8Array(await file.arrayBuffer()), info = imageInfo(bytes);
      if (!info) throw new Rule('Usa una imagen válida en JPG o PNG.');
      const path = folder(shop) + crypto.randomUUID() + (info.type === 'image/png' ? '.png' : '.jpg');
      pending.push({slot, path, bytes, type: info.type});
    }
  }
  try {
    for (const entry of pending) {
      const {slot, path, bytes, type} = entry;
      const saved = await files.upload(path, bytes, { contentType: type, upsert: false });
      if (saved.error) throw new Rule('No se pudo subir la imagen. Intenta otra vez.');
      fresh.push(path);
      const priorPath = brand[slot];
      if (priorPath) old.push(priorPath);
      brand[slot] = path;
    }
  } catch (error) {
    await removeAgendaBrandFiles(shop, fresh).catch(() => undefined);
    throw error;
  }
  for (const slot of slots) {
    if (!pending.some(x=>x.slot===slot) && form.has('remove_' + slot)) {
      const priorPath = brand[slot];
      if (priorPath) old.push(priorPath);
      brand[slot] = null;
    }
  }
  return { brand, old };
}
