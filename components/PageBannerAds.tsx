import { activeAds } from '@/lib/ads';
import PageBanner, { type BannerAd } from './PageBanner';

/** Busca los anuncios pagados activos y se los pasa al banner. Si la base de datos falla, el banner sale igual con el mensaje de Pichea. */
export default async function PageBannerAds() {
  let ads: BannerAd[] = [];
  try {
    ads = (await activeAds('home', undefined, 3)).map((a) => ({ id: a.id, headline: a.headline, name: a.name, img: a.image_url || a.photo }));
  } catch {
    ads = [];
  }
  return <PageBanner ads={ads} />;
}
