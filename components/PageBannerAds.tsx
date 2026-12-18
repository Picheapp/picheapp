import { activeAds, adHref } from '@/lib/ads';
import PageBanner, { type BannerAd } from './PageBanner';

/** Busca los anuncios de sección activos y se los pasa al banner. Si la base de datos falla, el banner sale igual con el mensaje de Pichea. */
export default async function PageBannerAds() {
  let ads: BannerAd[] = [];
  try {
    ads = (await activeAds('page', undefined, 3)).map((a) => ({ id: a.id, headline: a.headline, name: a.name, img: a.image_url || a.photo, href: adHref(a), sub: a.sub, cta: a.cta }));
  } catch {
    ads = [];
  }
  return <PageBanner ads={ads} />;
}
