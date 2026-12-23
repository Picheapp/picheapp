import { createHash } from 'node:crypto';
import { urlOficial } from './reglas';
import { canSeparateDuplicate } from './duplicate-review';

export const validPlaceId = (s: unknown): s is string => typeof s === 'string' && /^[A-Za-z0-9_-]{1,350}$/.test(s);
const cut = (s: unknown, n: number) => typeof s === 'string' ? s.trim().replace(/[\u0000-\u001f\u007f]+/g, ' ').slice(0,n) : '';
const phoneKey = (s?: string | null) => {
  const digits = (s ?? '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
  return digits.length === 10 ? digits : '';
};
const key = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function googleDraftInput(value: unknown) {
  if (!value || typeof value !== 'object') return null;
  const b = value as Record<string, unknown>;
  if (!validPlaceId(b.placeId) || b.confirmed !== true || (b.mode !== 'official' && b.mode !== 'manual')) return null;
  const town = cut(b.town, 80), category = cut(b.category, 60);
  if (!town || !category) return null;
  const url = urlOficial(b.url)?.href ?? null;
  if (b.mode === 'official') return url ? { placeId: b.placeId, town, category, mode: b.mode, url, name:'', address:'', phone:'' } as const : null;
  const source = cut(b.source, 180), name = cut(b.name, 120), address = cut(b.address, 200), phone = cut(b.phone, 30);
  if (!name || !address || source.length < 5 || /\b(?:google|goo\.gl|mapas|maps)\b/i.test(source) || (phone && !phoneKey(phone)) || (b.url && !url)) return null;
  return { placeId:b.placeId, town, category, mode:b.mode, url, name, address, phone } as const;
}

type Identity = { name:string; town:string; address?:string|null; phone?:string|null; google_place_id?:string|null };
export function listingDuplicate<T extends Identity>(incoming: Identity, rows: readonly T[]) {
  if (incoming.google_place_id) {
    const exact = rows.find((x) => x.google_place_id === incoming.google_place_id);
    if (exact) return exact;
  }
  const comparable = (x: Identity) => {
    const phone = phoneKey(incoming.phone);
    return key(x.town) === key(incoming.town) && (
      key(x.name) === key(incoming.name) || (phone !== '' && phone === phoneKey(x.phone))
    );
  };
  return rows.find(x => comparable(x) && !canSeparateDuplicate(
    {address:x.address, phone:x.phone, placeId:x.google_place_id},
    {address:incoming.address, phone:incoming.phone, placeId:incoming.google_place_id},
  ));
}

type Input = NonNullable<ReturnType<typeof googleDraftInput>>;
export function googleDraftRow(input: Input, fields:{ name:string; address?:string|null; phone?:string|null; url?:string|null }, category: string, type = 'Negocio') {
  // A stable primary key prevents two simultaneous submissions with the same Place ID.
  const id = 'borrador-' + createHash('sha256').update(input.placeId).digest('hex').slice(0, 28);
  return {
    id, name: cut(fields.name,120), address: cut(fields.address,200) || input.town, phone: cut(fields.phone,30) || null,
    town:input.town, category, type, website: urlOficial(fields.url)?.href ?? null,
    about:'', google_place_id:input.placeId, status:'pending' as const, featured:false, verified:false, claimed:false,
  };
}
