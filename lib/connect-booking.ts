import 'server-only';
import { db } from '@/lib/auth';
import { cleanLink } from '@/lib/connect-card';
import { acceptsPublicBookings } from '@/lib/public-booking';

export type BookingRow = { enabled: boolean; label_es: string; label_en: string; href: string | null };
export type BookingButton = { es: string; en: string; href: string };

export async function readBooking(listingId: string): Promise<BookingRow | null> {
  const c = db();
  if (!c) return null;
  const { data, error } = await c.from('connect_booking').select('enabled,label_es,label_en,href').eq('listing_id', listingId).maybeSingle();
  return error ? null : data as BookingRow | null;
}
// Página de reservas de Pichea, solo si el negocio las acepta.
export async function picheaBooking(listingId: string): Promise<string | null> {
  const { data } = await db()?.from('listings').select('status,bookable').eq('id', listingId).maybeSingle() ?? { data: null };
  if (!data || !acceptsPublicBookings(data)) return null;
  const pro = await (await import('@/lib/agenda/server')).available(listingId).catch(() => false), id = encodeURIComponent(listingId);
  return 'https://picheapp.com' + (pro ? '/citas/' + id : '/negocio/' + id + '?vista=reservas');
}
// Un botón que no lleva a ningún sitio no se muestra.
export async function bookingButton(listingId: string): Promise<BookingButton | null> {
  try {
    const row = await readBooking(listingId);
    if (!row?.enabled) return null;
    const href = row.href ? cleanLink(row.href) : await picheaBooking(listingId);
    return href ? { es: row.label_es, en: row.label_en, href } : null;
  } catch (error) {
    console.error('Connect booking failed', error);
    return null;
  }
}
