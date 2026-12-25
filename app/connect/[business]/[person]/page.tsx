import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { db } from '@/lib/auth';
import { cleanWeek, weekLines } from '@/lib/hours';
import { listingMap } from '@/lib/business-profile';
import { townCoords } from '@/lib/towns';
import { publicOffers } from '@/lib/offers';
import { liveDeals } from '@/lib/deals';
import CardView, { type CardData } from '@/components/connect/CardView';
import { bookingButton } from '@/lib/connect-booking';
import { brandUrl, readBrand } from '@/lib/connect-brand-server';
import { cleanLink, formatPhone } from '@/lib/connect-card';
import { profileImage, readProfile } from '@/lib/connect-profile-server';
import { cardLinks, findCard, safeEmail } from '@/lib/connect-server';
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
async function publicBusinessFacts(listingId: string) {
  try {
    const client = db();
    if (!client) return null;
    const { data: listing, error } = await client.from('listings')
      .select('id,name,town,address,lat,lng,hours,week_hours')
      .eq('id', listingId).eq('status', 'approved').maybeSingle();
    if (error || !listing) return null;
    const [coupons, deals] = await Promise.all([
      publicOffers(listing.id).catch(() => []),
      liveDeals({ listingId: listing.id, limit: 10 }).then(r => r.deals).catch(() => []),
    ]);
    const rawHours = listing.hours?.trim() || null, week = cleanWeek(listing.week_hours);
    const address = [listing.address?.trim(), listing.town?.trim()].filter(Boolean).filter((v): v is string => Boolean(v) && !/^(?:pr|puerto rico)$/i.test(String(v)));
    return { hours: rawHours, schedule: week ? weekLines(week) : [], address: [...new Set(address)].join(', '),
      map: listingMap({ ...listing, town: listing.town ?? '', townCenter: listing.town ? townCoords(listing.town) : null }),
      offers: coupons.length > 0 || deals.length > 0 };
  } catch { return null; }
}
export default async function Profile({ params, searchParams }: Params) {
  const card = await findCard(await params);
  if (!card) notFound();
  const url = cardLinks(card), file = '/connect/c/' + card.id;
  const [row, booking, p, facts] = await Promise.all([readBrand(card.listing_id), bookingButton(card.listing_id, url.profile), readProfile(card), publicBusinessFacts(card.listing_id)]), brand = row?.allowed ? row : null;
  const data: CardData & { gallery?: string[] } = {
    id: card.id, name: card.name, role: card.job_title ?? card.department, company: card.company,
    logo: (brand && brandUrl(brand.logo_path)) || (card.company_photo && cleanLink(card.company_photo)) || null,
    avatar: profileImage(p.avatar_path) ?? (card.photo_url && cleanLink(card.photo_url)) ?? null, cover: profileImage(p.cover_path),
    color: brand?.color ?? '#13264b', phone: card.work_phone && formatPhone(card.work_phone), whatsapp: card.work_whatsapp && formatPhone(card.work_whatsapp), email: card.work_email && safeEmail(card.work_email),
    profile: p.data, gallery: (p as typeof p & { galleryUrls?: string[] }).galleryUrls, booking: booking && { es: booking.es, en: booking.en, href: booking.schedule ? null : booking.href, schedule: booking.schedule },
    qr: file + '/qr?format=svg', contact: file + '/contact.vcf', wallet: null, google: null, share: url.profile, business: '/negocio/' + encodeURIComponent(card.listing_id),
  };
  return <div className={styles.page}>
    <Visit id={card.id} />
    <CardView card={data} start={(await searchParams).cita === '1'} />
    {facts && (facts.schedule.length > 0 || facts.hours || facts.map || facts.address || facts.offers) && <section className={styles.facts} aria-labelledby="connect-listing-details">
      <h2 id="connect-listing-details">Información del negocio</h2>
      {(facts.schedule.length > 0 || facts.hours) && <div>
        <h3>Horario</h3>
        {facts.schedule.length > 0 ? <dl>{facts.schedule.map(day => <div key={day.day}><dt>{day.day}</dt><dd>{day.text}</dd></div>)}</dl> : <p className={styles.raw}>{facts.hours}</p>}
      </div>}
      {(facts.address || facts.map) && <div>
        <h3>Ubicación</h3>
        {facts.address && <p>{facts.address}</p>}
        {facts.map && <a href={facts.map.directions} target="_blank" rel="noopener noreferrer">{facts.map.approximate ? 'Buscar en el mapa' : 'Cómo llegar'}</a>}
      </div>}
      {facts.offers && <div><h3>Ofertas disponibles</h3><a href={data.business + '#ofertas'}>Ver ofertas en la ficha</a></div>}
    </section>}
    <div className={styles.home}><a href="/">Explorar Pichea</a></div>
  </div>;
}
