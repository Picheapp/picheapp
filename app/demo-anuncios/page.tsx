import { notFound, redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false } };

export default function LegacyAdsBuilder() {
  if (process.env.VERCEL_ENV === 'production') notFound();
  redirect('/constructor-anuncios');
}
