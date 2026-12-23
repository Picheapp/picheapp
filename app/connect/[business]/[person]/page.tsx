import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import CardView, { type CardData } from '@/components/connect/CardView';
import { bookingButton } from '@/lib/connect-booking';
import { brandUrl, readBrand } from '@/lib/connect-brand-server';
import { cleanLink, formatPhone } from '@/lib/connect-card';
import { profileImage, readProfile } from '@/lib/connect-profile-server';
import { cardLinks, findCard, safeEmail } from '@/lib/connect-server';
import { googleWallet } from '@/lib/google-wallet';
import { walletSigning } from '@/lib/digital-wallet';
import Visit from './Visit';
import styles from './card.module.css';

export const dynamic = 'force-dynamic';
type Params = { params: Promise<{ business: string; person: string }>; searchParams: Promise<{ cita?: string }> };
export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const card = await findCard(await params).catch(() => null), robots = { index: false, follow: false };
  if (!card) return { title: 'PICHEA Connect', robots };
  const p = await readProfile(card), image = profileImage(p.cover_path) ?? profileImage(p.avatar_path);
  const title = card.name === card.company ? card.name : card.name + ' · ' + card.company, description = p.data.bio || [card.job_title, card.company].filter(Boolean).join(', ');
  return { title, description, robots, openGraph: { title, description, url: cardLinks(card).profile, type: 'profile', ...(image ? { images: [{ url: image }] } : {}) } };
}
export default async function Profile({ params, searchParams }: Params) {
  const card = await findCard(await params);
  if (!card) notFound();
  const url = cardLinks(card), file = '/connect/c/' + card.id;
  const [row, booking, p] = await Promise.all([readBrand(card.listing_id), bookingButton(card.listing_id, url.profile), readProfile(card)]), brand = row?.allowed ? row : null;
  const data: CardData = {
    id: card.id, name: card.name, role: card.job_title ?? card.department, company: card.company,
    logo: (brand && brandUrl(brand.logo_path)) || (card.company_photo && cleanLink(card.company_photo)) || null,
    avatar: profileImage(p.avatar_path) ?? (card.photo_url && cleanLink(card.photo_url)) ?? null, cover: profileImage(p.cover_path),
    color: brand?.color ?? '#13264b', phone: card.work_phone && formatPhone(card.work_phone), whatsapp: card.work_whatsapp && formatPhone(card.work_whatsapp), email: card.work_email && safeEmail(card.work_email),
    profile: p.data, booking: booking && { es: booking.es, en: booking.en, href: booking.schedule ? null : booking.href, schedule: booking.schedule },
    qr: file + '/qr?format=svg', contact: file + '/contact.vcf', wallet: walletSigning() ? file + '/digital-card.pkpass' : null, google: googleWallet() ? file + '/google-wallet' : null, share: url.profile, business: '/negocio/' + encodeURIComponent(card.listing_id),
  };
  return <div className={styles.page}><Visit id={card.id} /><CardView card={data} start={(await searchParams).cita === '1'} /></div>;
}
