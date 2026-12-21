import { notFound } from 'next/navigation';
import { businessTrialAccess } from '@/lib/business-trial';
import { requireSession } from '@/lib/auth';
import SponsoredDemo from '../demo-anuncios/SponsoredDemo';
import FormatGallery from './FormatGallery';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false } };

export default async function AdsBuilderPage() {
  if (process.env.VERCEL_ENV === 'production') {
    const session = await requireSession('/constructor-anuncios');
    if (session.profile.banned || (!session.isSys && !(await businessTrialAccess(session)))) notFound();
  }
  const day = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Puerto_Rico', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date());
  return <div style={{ padding: 16 }}><SponsoredDemo today={day} /><FormatGallery /></div>;
}
