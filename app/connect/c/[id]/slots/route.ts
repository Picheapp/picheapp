import { db } from '@/lib/auth';
import { readBooking } from '@/lib/connect-booking';
import { openSlots } from '@/lib/connect-profile';
import { findCard } from '@/lib/connect-server';
export const dynamic = 'force-dynamic';
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const card = await findCard(await params), c = db(), row = card && await readBooking(card.listing_id);
  if (!card || !c || !row?.enabled || row.mode !== 'calendar') return new Response(null, { status: 404 });
  const { data, error } = await c.from('connect_appointments').select('starts_at,minutes').eq('listing_id', card.listing_id).neq('status', 'cancelled').gte('starts_at', new Date(Date.now() - 86_400_000).toISOString()).limit(5000);
  if (error) return new Response(null, { status: 503 });
  return Response.json(openSlots(row, data ?? []), { headers: { 'Cache-Control': 'no-store' } });
}
