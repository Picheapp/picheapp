import 'server-only';
import { db, getSession } from '@/lib/auth';
import { cleanLink, formatPhone, makeShareLinks } from '@/lib/connect-card';

export const connectEnabled = () => process.env.PICHEA_CONNECT_ENABLED === '1';
type Link = { label: string; href: string };
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export const validSlug = (v: string) => v.length <= 60 && slug.test(v);
export const validCardId = (v: string) => uuid.test(v);
export const value = (form: FormData, key: string, max = 100) => {
  const str = form.get(key);
  return typeof str === 'string' ? str.trim().slice(0,max) : '';
};
export type CardDraft = {
  slug:string; name:string; job_title:string|null; department:string|null; work_email:string|null;
  work_phone:string|null; work_whatsapp:string|null; photo_url:string|null; quick_links: Link[];
};
export type PublicCard = CardDraft & { id:string; listing_id:string; business_slug:string; company:string; company_photo:string|null; };
export const safeEmail = (s: string) => /^[a-z0-9.!#$%&'*+/=?^_\x60{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(s) ? s : null;
export function safeLinks(links: unknown): Link[] {
  if (!Array.isArray(links)) return [];
  return links.slice(0,8).flatMap((x):Link[] => {
    if (!x || typeof x.label !== 'string' || typeof x.href !== 'string') return [];
    const href=cleanLink(x.href), label=x.label.trim().slice(0,70);
    return label && href ? [{label,href}] : [];
  });
}
export function draftFromForm(form: FormData): CardDraft | null {
  const slug = value(form,'slug',60).toLowerCase(), name=value(form,'name');
  const email=value(form,'work_email',254), tel=value(form,'work_phone',40), wa=value(form,'work_whatsapp',40), image=value(form,'photo_url',1024);
  const work_email=email ? safeEmail(email) : null;
  const work_phone=tel ? formatPhone(tel) : null;
  const work_whatsapp=wa ? formatPhone(wa) : null;
  const photo_url=image ? cleanLink(image) : null;
  if (!validSlug(slug) || !name || (email && !work_email) || (tel && !work_phone) || (wa && !work_whatsapp) || (image && !photo_url)) return null;
  const lines=value(form,'links',8192).split(/\r?\n/).filter(l=>l.trim());
  const entries=lines.map(l=>{ const i=l.indexOf('|'); return i>=0 ? { label:l.slice(0,i),href:l.slice(i+1).trim() } : null; });
  const quick_links=safeLinks(entries);
  if (quick_links.length !== lines.length) return null;
  return {slug,name,work_email,work_phone,work_whatsapp,photo_url,quick_links,job_title:value(form,'job_title')||null,department:value(form,'department')||null};
}
export async function findCard(by: { id: string } | { business: string; person: string }): Promise<PublicCard | null> {
  if (!connectEnabled()) return null;
  if ('id' in by ? !validCardId(by.id) : !validSlug(by.business) || !validSlug(by.person)) return null;
  const c = db();
  if (!c) return null;
  const q = c.from('connect_public_cards').select('id,listing_id,slug,business_slug,company,company_photo,name,job_title,department,work_email,work_phone,work_whatsapp,photo_url,quick_links');
  const { data, error } = await ('id' in by ? q.eq('id',by.id) : q.eq('business_slug',by.business).eq('slug',by.person)).maybeSingle();
  if (error && error.code !== 'PGRST116') throw new Error('Connect lookup failed');
  return (data as PublicCard|null) ?? null;
}
export const cardLinks = (card: PublicCard) => makeShareLinks(card.id,card.business_slug,card.slug);

/** Wallet passes are for the signed-in owner managing this listing’s Connect account. */
export async function findManagedWalletCard(id: string): Promise<PublicCard | null> {
  if (!connectEnabled() || !validCardId(id)) return null;
  const session = await getSession();
  if (!session || session.profile.banned) return null;
  const c = db();
  if (!c) return null;
  const card = await findCard({ id });
  if (!card) return null;
  const [listing, account] = await Promise.all([
    c.from('listings').select('id').eq('id', card.listing_id).eq('owner_id', session.user.id).maybeSingle(),
    c.from('connect_accounts').select('listing_id').eq('listing_id', card.listing_id)
      .eq('activated_owner_id', session.user.id).eq('enabled', true).maybeSingle(),
  ]);
  if (listing.error || account.error || !listing.data || !account.data) return null;
  return card;
}
