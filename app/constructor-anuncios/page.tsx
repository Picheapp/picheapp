import { requireSys } from '@/lib/auth';
import SponsoredDemo from '../demo-anuncios/SponsoredDemo';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false } };

export default async function AdsBuilderPage() {
  if (process.env.VERCEL_ENV === 'production') await requireSys('/constructor-anuncios');
  const day = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Puerto_Rico', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date());
  return <div style={{ padding: 16 }}><SponsoredDemo today={day} /></div>;
}
