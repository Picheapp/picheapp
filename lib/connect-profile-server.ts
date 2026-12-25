import 'server-only';
import { db } from '@/lib/auth';
import { safeLinks } from '@/lib/connect-server';
import { cleanProfile, emptyProfile, type ProfileData } from '@/lib/connect-profile';
import { brandUrl } from '@/lib/connect-brand-server';

export type StoredProfile = { data: ProfileData; avatar_path: string | null; cover_path: string | null; saved: boolean; galleryUrls: (string | null)[] };
export async function readProfile(card: { id: string; quick_links: unknown }): Promise<StoredProfile> {
  // Una tarjeta que nunca se editó aquí conserva sus enlaces de antes.
  const old: ProfileData = { ...emptyProfile, links: safeLinks(card.quick_links).map((l, i) => ({ id: 'q' + i, ...l, featured: false, on: true })) };
  const { data, error } = await db()?.from('connect_profiles').select('data,avatar_path,cover_path').eq('card_id', card.id).maybeSingle() ?? { data: null, error: null };
  if (error || !data) return { data: old, avatar_path: null, cover_path: null, saved: false, galleryUrls: [] };
  const clean = cleanProfile(data.data);
  return { data: clean, avatar_path: data.avatar_path, cover_path: data.cover_path, saved: true, galleryUrls: clean.gallery?.map(profileImage) ?? [] };
}
export const profileImage = (path: string | null) => brandUrl(path);
