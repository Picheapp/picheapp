import { notFound, redirect } from 'next/navigation';
import AdBuilder from '@/app/panel/anuncios/AdBuilder';
import SponsoredDemo from './SponsoredDemo';
import AdMock from '@/components/AdMock';
import '@/components/admock.css';
import { DEFAULT_PRICES, FORMATS } from '@/lib/adFormats';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false } };

async function noop() {
  'use server';
  redirect('/demo-anuncios');
}

/** Solo en vista previa: muestra el constructor de anuncios sin iniciar sesión. En producción no existe. */
export default function DemoAnuncios() {
  if (process.env.VERCEL_ENV === 'production') notFound();
  return (
    <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 20 }}>
      <h1 style={{ margin: 0 }}>Demo del constructor de anuncios</h1>
      <SponsoredDemo />
      <AdBuilder listings={[{ id: 'demo', name: 'El Mofongo Sabroso', photo: null }]} prices={DEFAULT_PRICES} off={[]} stripe={false} mode="demo" action={noop} />
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        {FORMATS.map((f) => (
          <div key={f.key} style={{ textAlign: 'center' }}>
            <AdMock format={f.key} headline="2x1 en mofongos este weekend" sub="Solo en Arecibo" name="El Mofongo Sabroso" cta="whatsapp" />
            <b>{f.name}</b>
          </div>
        ))}
      </div>
    </div>
  );
}
