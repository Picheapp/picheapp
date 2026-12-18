import { activeAds, adHref, type Ad } from '@/lib/ads';
import { AdBar, AdFull, type SlotAd } from './SiteAdsClient';

const slot = (a: Ad | undefined): SlotAd | null => (a ? { id: a.id, headline: a.headline, sub: a.sub, name: a.name, img: a.image_url || a.photo, href: adHref(a), cta: a.cta } : null);

/** Banner flaquito (arriba) y página completa, para todo el sitio. Si la base de datos falla, no sale nada. */
export async function SiteAdBar() {
  try {
    return <AdBar ad={slot((await activeAds('bar', undefined, 1))[0])} />;
  } catch {
    return null;
  }
}

export async function SiteAdFull() {
  try {
    return <AdFull ad={slot((await activeAds('full', undefined, 1))[0])} />;
  } catch {
    return null;
  }
}
