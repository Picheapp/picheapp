import { listingPhotoCredit } from '@/lib/listing-photo-credit';
import { businessTrialEnabled } from '@/lib/business-trial';
import { businessBadges } from '@/lib/business-badges';
import { acceptsPublicBookings } from '@/lib/public-booking';
import Link from 'next/link';
import { weekOf, type Week } from '@/lib/hours';
import OpenBadge from '@/components/OpenBadge';

import { notFound, permanentRedirect, redirect } from 'next/navigation';
import { canonicalListingId, isListingAlias } from '@/lib/listing-aliases';
import { listingSchemaType, pageMeta } from '@/lib/seo';
import JsonLd from '@/components/JsonLd';
import Icon from '@/components/Icon';
import { initials, listingImage, VBadge } from '@/components/ListingCard';
import CatIcon from '@/components/CatIcon';
import Hit from '@/components/Hit';
import { Stars } from '@/components/Dash';
import { categories } from '@/lib/data';
import { getListing } from '@/lib/db';
import { createAdminClient } from '@/lib/supabase/server';
import { addReview, startConversation } from '@/app/actions/more';
import { addDays, type BookingMode } from '@/lib/booking';
import { importedBusyDays } from '@/lib/icalImport';
import { reportListing } from '@/app/actions/more';
import CompareButton from '@/components/CompareButton';
import { feat } from '@/lib/features';
import BusinessTabs from './BusinessTabs';
import BrandedBooking from './BrandedBooking';
import { publicUrl } from '@/lib/public-sections';
import ServiceCatalog from './ServiceCatalog';
import FavButton from './FavButton';
import Store from './Store';
import AiSummary from './AiSummary';
import Stories, { type StoryItem } from '@/components/Stories';
import VideoEmbeds from '@/components/VideoEmbed';
import { getSettings, money } from '@/lib/auth';
import { hasStripe } from '@/lib/stripe';
import TvSlider from '@/components/TvSlider';
import { getTvVideos } from '@/lib/tv';
import { publicOffers } from '@/lib/offers';
import { claimOffer } from '@/app/actions/offers';
import { liveDeals } from '@/lib/deals';
import DealCard from '@/components/DealCard';
import { activeAds, adHref } from '@/lib/ads';
import { CTA_LABEL } from '@/lib/adFormats';
import { getCommunity, reviewSignals, publicAuthors } from '@/lib/community';
import Community, { CheckInBanner, ReportContent, CommunityNotice } from './Community';
import ReviewMedia from './ReviewMedia';
import { getReviewMedia } from '@/lib/review-media';
import { voteHelpful } from '@/app/actions/community';
import { TASK_CATS } from '@/lib/market';
import styles from './community.module.css';
import profile from './profile.module.css';
import ProfileEssentials, { WhatsAppMark } from './ProfileEssentials';
import { listingMap, listingWhatsApp } from '@/lib/business-profile';
import { townCoords } from '@/lib/towns';

export const revalidate = 60;

export async function generateMetadata({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{vista?:string}> }) {
  const { id } = await params;
  const keeper = canonicalListingId(id);
  const l = await getListing(keeper);
  if ((await searchParams).vista === 'reservas') return { title: l ? `Reservas · ${l.name}` : 'Reservas', robots: { index:false, follow:false }, alternates: { canonical: publicUrl(`/negocio/${encodeURIComponent(keeper)}`) } };
  if (!l) return { title: 'Pichea' };
  return pageMeta({
    title: `${l.name} — ${l.type} en ${l.town} | Pichea`,
    description: l.about?.slice(0, 155),
    path: `/negocio/${encodeURIComponent(keeper)}`,
    image: l.photo_url,
    imageAlt: l.name,
  });
}

const SCHEMA_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function openingSpec(week: Week) {
  return week.flatMap((d, i) => (d ? [{ '@type': 'OpeningHoursSpecification', dayOfWeek: SCHEMA_DAYS[i], opens: d[0], closes: d[1] === '24:00' ? '23:59' : d[1] }] : []));
}

function digits(s: string | null | undefined) {
  const d = (s || '').replace(/\D/g, '');
  if (!d) return '';
  return d.length === 10 ? `1${d}` : d;
}

function youtubeId(url: string | null | undefined) {
  if (!url) return null;
  const m = url.match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

type Review = { id: string; user_id: string; user_name: string | null; rating: number; body: string; reply: string | null; created_at: string; r_service: number | null; r_quality: number | null; r_price: number | null };

import { commentSpamMessage } from '@/lib/public-comment-spam';

const ERR: Record<string, string> = {
  fecha: 'Escoge una fecha válida.',
  reserva: 'No pudimos enviar la reserva. Intenta otra vez.',
  'reservas-no-disponibles': 'Este negocio no está aceptando reservas por Pichea ahora mismo.',
  sinchat: 'Este negocio todavía no tiene dueño en Pichea. Escríbele por WhatsApp o llámalo.',
  propio: 'No puedes reseñar tu propio negocio.',
  rating: 'Escoge de 1 a 5 estrellas.',
  review: 'No pudimos guardar tu reseña. Intenta de nuevo.',
  hora: 'Escoge una hora disponible.',
  ocupado: 'Esa fecha u hora ya está ocupada. Escoge otra.',
  cupon: 'Ese cupón no es válido o expiró.',
  cerrado: 'El negocio está cerrado ese día. Escoge otra fecha.',
  recurso: 'Esa persona o espacio ya está reservado a esa hora. Escoge otro o "Cualquiera".',
  stock: 'No hay suficiente inventario de un producto.',
  carrito: 'Escoge al menos un producto.',
};

export default async function BusinessPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; resena?: string; reportado?: string; comunidad?: string; vista?: string }>;
}) {
  const { id } = await params;
  const { error, resena, reportado, comunidad, vista } = await searchParams;
  if (isListingAlias(id)) permanentRedirect(`/negocio/${encodeURIComponent(canonicalListingId(id))}`);
  const l = await getListing(id);
  if (!l) notFound();
  const acceptsBookings = acceptsPublicBookings(l);
  const pro = acceptsBookings && await (await import('@/lib/agenda/server')).available(l.id).catch(()=>false);
  const proHref = '/citas/' + encodeURIComponent(l.id);

  const db = createAdminClient();
  const branded = vista === 'reservas';
  if (branded && pro) redirect(proHref);
  if (branded && (!acceptsBookings || !db || !(await businessTrialEnabled()))) notFound();
  let availabilityReady = Boolean(db);
  let reviews: Review[] = [];
  let busy: string[] = [];
  const taken: Record<string, string[]> = {};
  const bookedSlots: Record<string, (string|null)[]> = {};
  let resourceSchedulesReady = false;
  let resources: { id: string; name: string; kind: string; booking_schedule?: unknown }[] = [];
  let stories: StoryItem[] = [];
  let products: { id: string; name: string; price: number; stock: number | null; photo_url: string | null; description: string }[] = [];
  if (db) {
    const fetchResources=(select:string)=>db.from('resources').select(select).eq('listing_id', id).eq('active', true).order('sort').returns<typeof resources>();
    const useSchedules=acceptsBookings && l.booking_mode==='slot';
    const [initial, pr] = await Promise.all([
      fetchResources(useSchedules?'id,name,kind,booking_schedule':'id,name,kind'),
      db.from('products').select('id,name,price,stock,photo_url,description').eq('listing_id', id).eq('active', true).order('created_at'),
    ]);
    resourceSchedulesReady=Boolean(useSchedules && !initial.error);
    const rs=initial.error && useSchedules?await fetchResources('id,name,kind'):initial;
    availabilityReady = availabilityReady && !rs.error;
    resources = rs.data || [];
    const { data: sts } = await db.from('stories').select('id,url,kind,caption,listing_id').eq('listing_id', id).gt('expires_at', new Date().toISOString()).order('created_at');
    stories = (sts as StoryItem[]) || [];
    products = (pr.data as typeof products) || [];
  }
  if (db) {
    const today = new Date().toISOString().slice(0, 10);
    const [r, b] = await Promise.all([
      db.from('reviews').select('id,user_id,user_name,rating,body,reply,created_at,r_service,r_quality,r_price').eq('listing_id', id).eq('status', 'approved').order('created_at', { ascending: false }).limit(30),
      acceptsBookings
        ? db.from('bookings').select('date,end_date,time,status,resource_id').eq('listing_id', id).neq('status', 'cancelled').or(`date.gte.${today},end_date.gt.${today}`)
        : Promise.resolve({ error: null, data: [] as { date: string; end_date: string | null; time: string | null; status: string; resource_id: string|null }[] }),
    ]);
    availabilityReady = availabilityReady && !b.error;
    reviews = (r.data as Review[]) || [];
    const slotCount: Record<string, number> = {};
    const cap = Math.max(1, resources.length);
    for (const x of (b.data as { date: string; end_date: string | null; time: string | null; status: string; resource_id: string|null }[]) || []) {
      if (x.time) {
        const k = `${x.date}|${x.time}`;
        if(resourceSchedulesReady) (bookedSlots[k] ||= []).push(x.resource_id || null);
        slotCount[k] = (slotCount[k] || 0) + 1;
        if (slotCount[k] === cap) (taken[x.date] ||= []).push(x.time);
      }
      else if (x.status === 'confirmed') {
        if (x.end_date) for (let d = x.date; d < x.end_date; d = addDays(d, 1)) busy.push(d);
        else busy.push(x.date);
      }
    }
    if (acceptsBookings && l.ical_import) busy.push(...(await importedBusyDays(l.ical_import)));
    busy = [...new Set(busy)];
  }
  const settings = acceptsBookings ? await getSettings() : null;
  const bookingDetails = {
    id: l.id,
    about: l.about,
    address: l.address,
    bg: l.bg,
    bookable: Boolean(acceptsBookings),
    website: l.website,
    mode: (l.booking_mode as BookingMode) || 'day',
    slotMinutes: l.slot_minutes,
    openHour: l.open_hour,
    closeHour: l.close_hour,
    priceDay: l.price_day ? Number(l.price_day) : null,
    priceWeekend: l.price_weekend ? Number(l.price_weekend) : null,
    priceFrom: l.price_from ? Number(l.price_from) : null,
    extras: l.extras || [],
    weekHours: l.limit_to_hours ? weekOf(l) : null,
    resources,
    bookedSlots: resourceSchedulesReady && availabilityReady ? bookedSlots : undefined,
    services: (l.services || []).slice(0, 30),
    onlinePay: settings?.booking_online_pay === 'on' && hasStripe(),
  };
  if (branded) {
    if (!availabilityReady) return <section className="section"><h1>Reservas · {l.name}</h1><p>Ahora mismo no se pudo confirmar la disponibilidad. Intenta de nuevo antes de enviar una solicitud.</p><Link href={`/negocio/${encodeURIComponent(l.id)}`}>Ver ficha del negocio</Link></section>;
    return <BrandedBooking name={l.name} id={l.id} town={l.town} photo={l.photo_url} error={error ? ERR[error] : undefined}
      props={{ listing:bookingDetails, showDetails:false, busy, taken }} />;
  }
  const [community, signals, authors] = await Promise.all([getCommunity(id), reviewSignals(id, reviews), publicAuthors(reviews.map(r=>r.user_id))]);
  const portfolioResult=db?await db.from("listing_portfolio").select("id,title,category,description,photo_url").eq("listing_id",id).order("created_at",{ascending:false}).limit(30):null;
  const portfolio=(portfolioResult?.data||[]).filter(p=>[l.photo_url,...(l.gallery||[])].includes(p.photo_url));
  const media = await getReviewMedia(reviews.map(r=>r.id), reviews.filter(r=>signals[r.id]?.own).map(r=>r.id));
  const avg = reviews.length ? reviews.reduce((a, b) => a + b.rating, 0) / reviews.length : 0;
  const crit = (k: 'r_service' | 'r_quality' | 'r_price') => {
    const v = reviews.map((r) => r[k]).filter((x): x is number => typeof x === 'number');
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
  };
  const criteria = [
    ['Servicio', crit('r_service')],
    ['Calidad', crit('r_quality')],
    ['Precio', crit('r_price')],
  ] as const;

  const img = listingImage(l);
  const cat = categories.find((c) => c.slug === l.category);
  const taskAliases: Record<string,string> = {contratistas:'handyman','servicios-digitales':'digital',dj:'eventos',electricistas:'electricista',plomeros:'plomero',mecanicos:'mecanico'};
  const taskCategory = TASK_CATS.find(c=>c.slug === (taskAliases[l.category] || l.category)) || (cat?.section==='servicios' ? TASK_CATS.find(c=>c.slug==='otros') : undefined);
  const week = weekOf(l);
  const phone = digits(l.phone);
  const whatsapp = listingWhatsApp(l.whatsapp, l.name);
  const map = listingMap({ ...l, townCenter: townCoords(l.town) ?? (l.address ? townCoords(l.address) : null) });
  const hasHours = Boolean(week || l.hours?.trim());
  const web = l.website ? (/^https?:\/\//i.test(l.website) ? l.website : `https://${l.website}`) : null;
  const yt = youtubeId(l.video_url);
  const [tv, offers, deals, sponsored, st] = await Promise.all([getTvVideos({ listingId: l.id }).then((r) => r.videos), publicOffers(l.id), liveDeals({ listingId: l.id, limit: 10 }).then((r) => r.deals), activeAds('listing', undefined, 1, { category: l.category, exclude: l.id }).catch(() => []), settings ?? getSettings()]);

  const photoCredit = l.photo_url ? listingPhotoCredit(l.photo_credit) : null;

  return (
    <div>
      <Hit id={l.id} town={l.town} web={web} />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': listingSchemaType(l.category, l.type),
          name: l.name,
          description: l.about,
          url: publicUrl(`/negocio/${encodeURIComponent(l.id)}`),
          image: img || undefined,
          telephone: l.phone || undefined,
          address: { '@type': 'PostalAddress', streetAddress: l.address, addressLocality: l.town, addressRegion: 'PR', addressCountry: 'US' },
          geo: map?.exact ? { '@type': 'GeoCoordinates', latitude: map.exact[0], longitude: map.exact[1] } : undefined,
          openingHoursSpecification: week ? openingSpec(week) : undefined,
          aggregateRating: reviews.length ? { '@type': 'AggregateRating', ratingValue: avg.toFixed(1), reviewCount: reviews.length } : undefined,
        }}
      />
      <div className={`biz-hero ${styles.profileHero}`} style={{ background: cat?.bg || l.bg, overflow: 'hidden' }}>
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} alt={l.name} className="cover" />
        ) : (
          <span style={{ color: cat?.fg, display: 'flex' }}>{cat ? <CatIcon name={cat.icon} size={72} /> : initials(l.name)}</span>
        )}
        <div className="top">
          <Link href={`/explorar/${l.category}`} className="icon-btn light" aria-label="Volver">
            <Icon name="back" size={20} stroke={2.2} />
          </Link>
          <div className="row gap-8">
            <FavButton id={l.id} />
          </div>
        </div>
      </div>

      <div className={`biz-sheet ${styles.profileSheet} ${profile.sheet}`}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span className="kind">
            {l.type}
          </span>
          <h1>
            {l.name}
            {l.verified ? <VBadge /> : null}
          </h1>
          {businessBadges(l, hasHours).includes('Perfil reclamado') && (
            <span className="meta">Perfil reclamado · El negocio administra esta ficha</span>
          )}
          {reviews.length > 0 && (
            <a href="#resenas" className="row gap-8" style={{ fontSize: 13, fontWeight: 700 }}>
              <Stars n={avg} /> {avg.toFixed(1)} · {reviews.length} reseña{reviews.length === 1 ? '' : 's'}
            </a>
          )}
          {l.address && (
            <span className="meta" style={{ fontSize: 13 }}>
              <Icon name="pin" size={14} /> {l.address}
            </span>
          )}
          {week ? <OpenBadge week={week} /> : null}
        </div>

        {(whatsapp || phone || l.owner_id || web || map || acceptsBookings) && (
          <div id="contacto" className={profile.actions} aria-label="Contactar al negocio">
            {acceptsBookings && <a className={profile.reserve} data-track="booking" href={pro ? proHref : "#informacion"}>Reservar ahora</a>}
            {whatsapp && (
              <a className={profile.whatsapp} href={whatsapp} target="_blank" rel="noopener noreferrer">
                <WhatsAppMark /> WhatsApp
              </a>
            )}
            {phone && <a href={`tel:+${phone}`}><Icon name="phone" size={19} /> Llamar</a>}
            {l.owner_id && (
              <form action={startConversation}>
                <input type="hidden" name="kind" value="listing" />
                <input type="hidden" name="ref" value={l.id} />
                <button type="submit"><Icon name="chat" size={19} /> Chat en Pichea</button>
              </form>
            )}
            {web && <a href={web} target="_blank" rel="noopener noreferrer"><Icon name="globe" size={19} /> Sitio web</a>}
            {map && <a href="#ubicacion"><Icon name="pin" size={19} /> Ubicación</a>}
          </div>
        )}
        <nav className={`${styles.sectionNav} ${profile.nav}`} aria-label="Secciones del negocio">
          <a href="#informacion">Información</a>
          {!l.claimed && <a href={'/reclamar/'+l.id}>Reclamar negocio</a>}
          {hasHours && <a href="#horario">Horario</a>}
          {map && <a href="#ubicacion">Mapa</a>}
          {products.length > 0 && <a href="#tienda">Productos</a>}
          {(offers.length > 0 || deals.length > 0) && <a href="#ofertas">Ofertas</a>}
          {portfolio.length > 0 && <a href="#portafolio">Portafolio</a>}
          <a href="#resenas">Reseñas</a>
          {community.ready && <a href="#colecciones">Mis lugares</a>}
          {community.ready && community.waitlistEnabled && <a href="#espera">Lista de espera</a>}
          {community.ready && <a href="#preguntas">Preguntas</a>}
        </nav>
        <ProfileEssentials name={l.name} town={l.town} address={l.address} week={week} hours={l.hours?.trim() || null} map={map} />
        <CheckInBanner id={l.id} data={community} code={comunidad}/>

        <div className="stats">
          {l.verified ? (
            <div className="stat stat-verified">
              <b>
                <VBadge /> Verificado
              </b>
              <span>por Pichea</span>
            </div>
          ) : (
            <div className="stat" style={{ background: '#F4F4F5' }}>
              <b style={{ color: '#141414', textTransform: 'capitalize' }}>{l.town}</b>
              <span>Puerto Rico</span>
            </div>
          )}
          <div className="stat" style={{ background: '#EEF3F9' }}>
            <b style={{ color: '#2b2b2b' }}>{l.owner_id ? 'Chat' : whatsapp ? 'WhatsApp' : 'Contacto'}</b>
            <span>{l.owner_id ? 'en la app' : whatsapp ? 'contacto directo' : 'en Pichea'}</span>
          </div>
          <div className="stat" style={{ background: '#FFF4D6' }}>
            <b style={{ color: '#8A5A00' }}>{acceptsBookings ? 'Reservas' : `${reviews.length} reseñas`}</b>
            <span>{acceptsBookings ? 'en la app' : avg ? `${avg.toFixed(1)} ★` : 'sé el primero'}</span>
          </div>
        </div>


        {error && ERR[error] && (
          <div className="info" style={{ background: '#FDE2E4', color: '#9B1C1C', fontWeight: 600 }}>
            {ERR[error]}
          </div>
        )}

        {photoCredit && (
          <span className="credit">
            Foto: {photoCredit.href ? <a href={photoCredit.href} target="_blank" rel="noopener noreferrer">{photoCredit.label}</a> : photoCredit.label}{photoCredit.license && photoCredit.licenseUrl && <> · <a href={photoCredit.licenseUrl} target="_blank" rel="noopener noreferrer">{photoCredit.license}</a></>}. <Link href="/creditos">Créditos</Link>
          </span>
        )}

        {l.features && l.features.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {l.features.map((slug) => {
              const f = feat(slug);
              return f ? (
                <span key={slug} className="pill-btn" style={{ height: 34, display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                  {f.icon} {f.label}
                </span>
              ) : null;
            })}
          </div>
        )}

        {l.gallery && l.gallery.length > 0 && (
          <div className="hscroll" style={{ gap: 8 }}>
            {l.gallery.map((g) => (
              <a key={g} href={g} target="_blank" rel="noopener" style={{ flexShrink: 0 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={g} alt={`Foto de ${l.name}`} loading="lazy" style={{ width: 150, height: 110, objectFit: 'cover', borderRadius: 14 }} />
              </a>
            ))}
          </div>
        )}

        <div id="informacion" style={{scrollMarginTop:90}}>
        {pro ? <a className="cta" href={proHref}>Ver horarios y reservar</a> : acceptsBookings ? <BusinessTabs
          listing={bookingDetails}
          showDetails={false}
          busy={busy}
          taken={taken}
        /> : <div className="info">{l.about || 'Este negocio todavía no ha añadido su descripción.'}</div>}
        </div>

        {products.length > 0 && <Store listingId={l.id} products={products} menu={l.category === 'restaurantes'} />}

        {(offers.length > 0 || deals.length > 0) && (
          <section id="ofertas" className={`${profile.block} ${profile.offers}`} aria-labelledby="listing-offers">
            <div className={profile.blockHead}>
              <span className={profile.blockIcon}><Icon name="star" size={22} /></span>
              <div><h2 id="listing-offers">Ofertas</h2><p>Promociones disponibles</p></div>
            </div>
            <div className="hscroll" style={{ gap: 10 }}>
              {deals.map((d) => (
                <DealCard key={d.id} d={d} showBiz={false} />
              ))}
              {offers.map((o) => (
                <form key={o.id} action={claimOffer} className="offer-card">
                  <input type="hidden" name="listing_id" value={l.id} />
                  <input type="hidden" name="coupon_id" value={o.id} />
                  <b className="offer-pct">{o.percent}%</b>
                  <span className="offer-t">{o.title || 'de descuento'}</span>
                  {o.expires && <span className="offer-x">Hasta {new Date(o.expires + 'T12:00:00').toLocaleDateString('es-PR', { day: 'numeric', month: 'short' })}</span>}
                  <button className="btn-s red" type="submit">
                    Obtener cupón
                  </button>
                </form>
              ))}
            </div>
          </section>
        )}

        {stories.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span style={{ fontSize: 16, fontWeight: 800 }}>Historias</span>
            <Stories items={stories.map((x) => ({ ...x, name: l.name, logo: l.photo_url }))} />
          </div>
        )}

        <ServiceCatalog services={l.services || []} menu={l.category === 'restaurantes' && products.length === 0} bookable={Boolean(acceptsBookings)} />

        {tv.length > 0 && <TvSlider items={tv.map((v) => ({ id: v.id, youtube_id: v.youtube_id, title: v.title }))} title={tv.length > 1 ? 'Entrevistas en Pichea TV' : 'Entrevista en Pichea TV'} more={null} />}

        {(l.videos ?? []).length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span style={{ fontSize: 16, fontWeight: 800 }}>Videos y reels</span>
            <VideoEmbeds urls={l.videos ?? []} />
          </div>
        )}

        {(l.google_url || l.instagram || l.facebook || l.tiktok) && (
          <div className="social-row">
            {l.google_url && (
              <a href={l.google_url} target="_blank" rel="noopener">
                ⭐ Reseñas en Google
              </a>
            )}
            {l.instagram && (
              <a href={`https://instagram.com/${l.instagram}`} target="_blank" rel="noopener">
                Instagram
              </a>
            )}
            {l.facebook && (
              <a href={`https://facebook.com/${l.facebook}`} target="_blank" rel="noopener">
                Facebook
              </a>
            )}
            {l.tiktok && (
              <a href={`https://tiktok.com/@${l.tiktok}`} target="_blank" rel="noopener">
                TikTok
              </a>
            )}
          </div>
        )}

        {yt && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span style={{ fontSize: 16, fontWeight: 800 }}>Pichea TV</span>
            <div style={{ position: 'relative', paddingTop: '56.25%', borderRadius: 16, overflow: 'hidden', background: '#000' }}>
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${yt}`}
                title={`Video de ${l.name}`}
                allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
              />
            </div>
          </div>
        )}

        {sponsored.map((a) => (
          <div key={a.id} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span style={{ fontSize: 16, fontWeight: 800 }}>Te puede interesar</span>
            <a href={adHref(a)} className="ad-listing">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {(a.image_url || a.photo) && <img src={(a.image_url || a.photo) as string} alt="" loading="lazy" />}
              <div style={{ minWidth: 0 }}>
                <span className="k">Patrocinado · {a.name}</span>
                <b>{a.headline}</b>
                {a.sub && <span>{a.sub}</span>}
                <span style={{ display: 'block', color: '#F52235', fontWeight: 800, marginTop: 4 }}>{CTA_LABEL[a.cta] || 'Ver más'} →</span>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/ad?v=${a.id}`} alt="" width={1} height={1} style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }} />
            </a>
          </div>
        ))}

        {taskCategory && <div id="cotizar" className={styles.quoteCallout}>
          <div><h3>¿Necesitas presupuestos?</h3><p>Describe tu trabajo y recibe cotizaciones de profesionales en Pichea.</p></div>
          <Link className={styles.primary} href={`/tareas/nueva?category=${encodeURIComponent(taskCategory.slug)}&town=${encodeURIComponent(l.town)}`}>Pedir cotizaciones</Link>
        </div>}
        {portfolio.length>0&&<div id="portafolio" style={{scrollMarginTop:90}}><h2 style={{fontSize:19,marginBottom:12}}>Trabajos realizados</h2><div className="ops-grid">{portfolio.map(item=><article className="ops-card" key={item.id}><img src={item.photo_url} alt={item.title} className="ops-portfolio-photo" loading="lazy"/><span className="ops-pill">{item.category}</span><h3>{item.title}</h3>{item.description&&<p>{item.description}</p>}</article>)}</div></div>}
        <Community id={l.id} owner={Boolean(l.owner_id)} data={community} code={comunidad}/>
        <div id="resenas" className={styles.reviewsBlock}>
          <div className={styles.reviewsBar}>
            <div className={styles.reviewsTitle}><span aria-hidden="true"><Icon name="star" size={23}/></span><div><h2>Reseñas</h2><p>Experiencias de quienes ya visitaron.</p></div></div>
            {reviews.length > 0 && (
              <span className="row gap-8" style={{ fontSize: 13, fontWeight: 700 }}>
                <Stars n={avg} /> {avg.toFixed(1)}
              </span>
            )}
          </div>
          {reviews.length >= 3 && <AiSummary id={l.id} />}
          {l.google_url && (
            <a href={l.google_url} target="_blank" rel="noopener" className="btn-s ghost" style={{ alignSelf: 'flex-start' }}>
              ⭐ Ver o dejar reseña en Google
            </a>
          )}
          {criteria.some(([, v]) => v > 0) && (
            <div className="stats">
              {criteria.map(([k, v]) => (
                <div key={k} className="stat" style={{ background: '#F5F7FA' }}>
                  <b style={{ color: '#2b2b2b' }}>{v ? v.toFixed(1) : '—'}</b>
                  <span>{k}</span>
                </div>
              ))}
            </div>
          )}
          {commentSpamMessage(error) && <p className="info" role="alert">{commentSpamMessage(error)}</p>}
          {comunidad?.startsWith('archivo') && <CommunityNotice code={comunidad}/>}
          {resena === 'ok' && (
            <div className="info" style={{ background: '#EAF6EF', color: '#1E6B3E', fontWeight: 600 }}>
              ¡Gracias! Tu reseña se publicó.
            </div>
          )}
          {resena==='revision'&&<div className="info">Tu edición se guardó. La reseña continúa bajo revisión.</div>}
          {reviews.length === 0 && <div className={styles.reviewsEmpty}><div><strong>Todavía no hay reseñas</strong><p>¿Ya visitaste este lugar? Cuéntanos cómo te fue.</p></div><a href="#escribir-resena">Escribir reseña</a></div>}
          {reviews.map((r) => (
            <div key={r.id} className="info" style={{ background: '#fff', border: '1px solid #E6EAF0', display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div className="row between">
                <strong>{authors[r.user_id] ? <Link href={'/comunidad/'+authors[r.user_id].id}>{authors[r.user_id].alias}</Link> : r.user_name || 'Cliente'}</strong>
                <Stars n={r.rating} size={13} />
              </div>
              <div className={styles.reviewMeta}>
                <time dateTime={r.created_at}>{new Date(r.created_at).toLocaleDateString('es-PR',{timeZone:'America/Puerto_Rico',day:'numeric',month:'short',year:'numeric'})}</time>
                {signals[r.id]?.verified && <span className={styles.verified}><Icon name="check" size={13}/> Reserva registrada</span>}
              </div>
              {r.body && <span style={{overflowWrap:'anywhere'}}>{r.body}</span>}
              {community.ready && <ReviewMedia id={l.id} own={Boolean(signals[r.id]?.own)} media={media[r.id]}/>}
              {r.reply && (
                <span style={{ background: '#F5F7FA', borderRadius: 10, padding: '8px 10px', fontSize: 13 }}>
                  <strong>Respuesta del negocio:</strong> {r.reply}
                </span>
              )}
              {community.ready && <div className={styles.reviewActions}>
                {community.signedIn && !signals[r.id]?.own ? <form action={voteHelpful}>
                  <input type="hidden" name="listing_id" value={l.id}/>
                  <input type="hidden" name="review_id" value={r.id}/>
                  <input type="hidden" name="operation" value={signals[r.id]?.voted?'remove':'add'}/>
                  <button aria-pressed={Boolean(signals[r.id]?.voted)} className={styles.vote} type="submit">{signals[r.id]?.voted?'✓ Útil':'¿Fue útil?'} · {signals[r.id]?.count ?? 0}</button>
                </form> : <span className="sub">{signals[r.id]?.count ?? 0} votos útiles</span>}
              </div>}
              {community.signedIn && !signals[r.id]?.own && <ReportContent listingId={l.id} refId={r.id} kind="review"/>}
            </div>
          ))}
          <form id="escribir-resena" action={addReview} className="panel" style={{ gap: 10, scrollMarginTop: 90 }}>
            <input type="hidden" name="listing_id" value={l.id} />
            <h3>Escribe tu reseña</h3>
            <div className="rate-pick" role="radiogroup" aria-label="Estrellas">
              {[5, 4, 3, 2, 1].map((n) => (
                <span key={n} style={{ display: 'contents' }}>
                  <input type="radio" id={`r${n}`} name="rating" value={n} required />
                  <label htmlFor={`r${n}`} aria-label={`${n} estrellas`}>
                    ★
                  </label>
                </span>
              ))}
            </div>
            <div className="row gap-8">
              {[
                ['r_service', 'Servicio'],
                ['r_quality', 'Calidad'],
                ['r_price', 'Precio'],
              ].map(([k, lbl]) => (
                <div key={k} className="field" style={{ flex: 1 }}>
                  <label htmlFor={k}>{lbl}</label>
                  <select id={k} name={k} defaultValue="">
                    <option value="">—</option>
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n}★
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
            <div className="field">
              <textarea name="body" rows={3} maxLength={1200} placeholder="¿Cómo te fue?" />
            </div>
            <button className="cta navy" type="submit" style={{ height: 46, fontSize: 15 }}>
              Publicar reseña
            </button>
          </form>
        </div>

        {!l.claimed && (
          <div className="claim claim-bottom">
            <span className="unverified">Sin verificar</span>
            <b>¿Es tu negocio?</b>
            <p>
              Este perfil se creó con información pública y todavía no ha sido reclamado. Reclámalo gratis para subir tus
              fotos, corregir los datos y recibir clientes, mensajes y reservas.
            </p>
            <Link className="cta" style={{ height: 44, fontSize: 14 }} href={`/reclamar/${l.id}`}>
              Reclamar este negocio
            </Link>
          </div>
        )}
      </div>

      <div style={{ padding: '0 20px 120px', display: 'flex', flexDirection: 'column', gap: 10, background: 'var(--bg)' }}>
        <CompareButton id={l.id} name={l.name} />
        {reportado ? (
          <div className="info" style={{ background: '#EAF6EF', color: '#1E6B3E', fontWeight: 600 }}>
            Gracias. Revisaremos este perfil.
          </div>
        ) : (
          <details className="panel">
            <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: 14 }}>Reportar este perfil</summary>
            <form action={reportListing} className="form" style={{ marginTop: 10 }}>
              <input type="hidden" name="ref" value={l.id} />
              <input type="hidden" name="kind" value="listing" />
              <div className="field">
                <select name="reason" required defaultValue="">
                  <option value="" disabled>
                    ¿Qué pasa?
                  </option>
                  <option>Información incorrecta</option>
                  <option>Negocio cerrado</option>
                  <option>Fraude o estafa</option>
                  <option>Contenido ofensivo</option>
                  <option>Otro</option>
                </select>
              </div>
              <div className="field">
                <textarea name="details" rows={2} maxLength={800} placeholder="Detalles (opcional)" />
              </div>
              <button className="btn-s ghost" type="submit">
                Enviar reporte
              </button>
            </form>
          </details>
        )}
      </div>

      {(acceptsBookings || whatsapp || phone || l.owner_id || map) && <div className="action-bar">
        {l.owner_id ? (
          <form action={startConversation} style={{ display: 'contents' }}>
            <input type="hidden" name="kind" value="listing" />
            <input type="hidden" name="ref" value={l.id} />
            <button className="sq" type="submit" aria-label="Enviar mensaje" style={{ border: 0, cursor: 'pointer' }}>
              <Icon name="chat" size={22} />
            </button>
          </form>
        ) : whatsapp && acceptsBookings ? (
          <a className="sq" href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label="Escribir por WhatsApp">
            <WhatsAppMark size={22} />
          </a>
        ) : null}
        {phone && (acceptsBookings || whatsapp) && <a className="sq" href={`tel:+${phone}`} aria-label="Llamar"><Icon name="phone" size={22} /></a>}
        {acceptsBookings || whatsapp || phone || l.owner_id ? (
          <a className="cta" data-track={acceptsBookings ? 'booking' : undefined} href={pro ? proHref : acceptsBookings ? '#informacion' : whatsapp ?? (phone ? `tel:+${phone}` : '#contacto')}>
            {pro ? 'Ver horarios y reservar' : acceptsBookings ? 'Reservar ahora' : whatsapp ? 'Escribir por WhatsApp' : phone ? 'Llamar' : 'Contactar'}
          </a>
        ) : map ? <a className="cta" href="#ubicacion">Ver ubicación</a> : null}
      </div>}
    </div>
  );
}
