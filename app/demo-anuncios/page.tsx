import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false } };

export default function LegacyAdsBuilder() {
  redirect('/constructor-anuncios');
}
