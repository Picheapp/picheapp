import 'server-only';
import { ImageResponse } from 'next/og';
import { nameSize, palette } from '@/lib/connect-brand';
import type { BrandImage, WalletBrand } from '@/lib/connect-brand-server';
import { walletMark } from '@/lib/wallet-images';

type Lines = { name: string; role: string | null; company: string | null };
const png = async (image: ImageResponse) => Buffer.from(await image.arrayBuffer());
const fit = (i: { width: number; height: number }, w: number, h: number) => { const k = Math.min(w / i.width, h / i.height); return { width: Math.max(1, Math.round(i.width * k)), height: Math.max(1, Math.round(i.height * k)) }; };

// Franja de 375x144 puntos. El nombre va dibujado aquí para que uno largo baje de línea y no tape el logo.
export async function walletStrip({ name, role, company }: Lines, scale: number, brand: WalletBrand | null = null, face: BrandImage | null = null, logo = true): Promise<Buffer> {
  const px = (n: number) => n * scale;
  const cut = (v: string, n: number) => v.length > n ? v.slice(0, n - 1).trimEnd() + '…' : v;
  const p = brand && palette(brand.color, brand.logoBg), photo = brand?.photo;
  const big = brand && fit(brand.logo, px(142), px(116));
  const cover = photo && (() => { const k = Math.max(px(375) / photo.width, px(144) / photo.height); return { width: photo.width * k, height: photo.height * k }; })();
  const side = px(116), round = face && (() => { const k = side / Math.min(face.width, face.height); return { width: face.width * k, height: face.height * k }; })();
  return png(new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', overflow: 'hidden', color: p && !photo ? p.fg : '#ffffff',
      backgroundImage: p ? `linear-gradient(90deg, ${p.bg} 0%, ${p.end} 100%)` : 'linear-gradient(90deg, #000000 0%, #003a5c 100%)' }}>
      {photo && cover ? <img src={photo.uri} alt="" width={cover.width} height={cover.height} style={{ position: 'absolute', left: (px(375) - cover.width) / 2, top: (px(144) - cover.height) / 2 }} />
        : face || !logo && brand ? null : brand && big ? <img src={brand.logo.uri} alt="" width={big.width} height={big.height} style={{ position: 'absolute', left: px(287) - big.width / 2, top: (px(144) - big.height) / 2 }} />
        : <img src={walletMark} alt="" width={px(200)} height={px(166.5)} style={{ position: 'absolute', left: px(209), top: px(-11) }} />}
      {photo && <div style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'flex', backgroundImage: 'linear-gradient(90deg, rgba(0,0,0,.8) 0%, rgba(0,0,0,.55) 55%, rgba(0,0,0,.15) 100%)' }} />}
      {face && round && <div style={{ position: 'absolute', left: px(287) - side / 2, top: (px(144) - side) / 2, width: side, height: side, borderRadius: side, overflow: 'hidden', display: 'flex', border: px(3) + 'px solid #ffffff' }}>
        <img src={face.uri} alt="" width={round.width} height={round.height} style={{ position: 'absolute', left: (side - round.width) / 2 - px(3), top: (side - round.height) / 2 - px(3) }} /></div>}
      <div style={{ position: 'absolute', left: px(16), top: 0, width: px(194), height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <div style={{ display: 'flex', fontSize: px(nameSize(name)), lineHeight: 1.1 }}>{cut(name, 60)}</div>
        {role && <div style={{ display: 'flex', fontSize: px(14), lineHeight: 1.2, marginTop: px(6) }}>{cut(role, 42)}</div>}
        {company && <div style={{ display: 'flex', fontSize: px(12), lineHeight: 1.2, marginTop: px(4), color: p ? (photo ? '#ffffff' : p.label) : '#7fd3ff' }}>{cut(company, 30)}</div>}
      </div>
    </div>,
    { width: px(375), height: px(144) },
  ));
}

export async function brandLogo(brand: WalletBrand, scale: number) {
  const s = fit(brand.logo, 100 * scale, 36 * scale);
  return png(new ImageResponse(<img src={brand.logo.uri} alt="" width={s.width} height={s.height} />, s));
}
export async function brandIcon(brand: WalletBrand, scale: number) {
  const k = 29 * scale, s = fit(brand.logo, k * .76, k * .76);
  return png(new ImageResponse(<div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: brand.color }}><img src={brand.logo.uri} alt="" width={s.width} height={s.height} /></div>, { width: k, height: k }));
}
