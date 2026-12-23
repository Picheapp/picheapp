import { notFound } from 'next/navigation';
import Demo from './Demo';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Booking Pro · Demostración', robots: { index: false, follow: false } };
export default function Page() {
  if (process.env.VERCEL_ENV !== 'preview' && process.env.NODE_ENV === 'production') notFound();
  return <Demo />;
}
