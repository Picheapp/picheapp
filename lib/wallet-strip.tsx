import 'server-only';
import { ImageResponse } from 'next/og';
import { walletMark } from '@/lib/wallet-images';

type Lines = { name: string; role: string | null; company: string | null };

// Franja de 375x144 puntos. El nombre va dibujado aquí para que uno largo baje de línea y no tape la X.
export async function walletStrip({ name, role, company }: Lines, scale: number): Promise<Buffer> {
  const px = (n: number) => n * scale;
  const longest = Math.max(...name.split(/\s+/).map(w => w.length));
  const size = name.length > 34 || longest > 14 ? 20 : name.length > 18 || longest > 10 ? 26 : 35;
  const cut = (v: string, n: number) => v.length > n ? v.slice(0, n - 1).trimEnd() + '…' : v;
  const image = new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', overflow: 'hidden', color: '#fff',
      backgroundImage: 'linear-gradient(90deg, #000000 0%, #003a5c 100%)' }}>
      <img src={walletMark} alt="" width={px(200)} height={px(166.5)} style={{ position: 'absolute', left: px(209), top: px(-11) }} />
      <div style={{ position: 'absolute', left: px(16), top: 0, width: px(194), height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <div style={{ display: 'flex', fontSize: px(size), lineHeight: 1.1 }}>{cut(name, 60)}</div>
        {role && <div style={{ display: 'flex', fontSize: px(14), lineHeight: 1.2, marginTop: px(6) }}>{cut(role, 42)}</div>}
        {company && <div style={{ display: 'flex', fontSize: px(12), lineHeight: 1.2, marginTop: px(4), color: '#7fd3ff' }}>{cut(company, 30)}</div>}
      </div>
    </div>,
    { width: px(375), height: px(144) },
  );
  return Buffer.from(await image.arrayBuffer());
}
