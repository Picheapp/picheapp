import { createAdminClient } from '@/lib/supabase/server';
import { icalToken } from '@/lib/ical';
import { addDays } from '@/lib/booking';

export const dynamic = 'force-dynamic';

const esc = (s: string) => s.replace(/[\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');
const d8 = (iso: string) => iso.replace(/-/g, '');

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const k = new URL(req.url).searchParams.get('k');
  if (!k || k !== icalToken(id)) return new Response('No autorizado', { status: 401 });
  const db = createAdminClient();
  if (!db) return new Response('Sin base de datos', { status: 503 });
  const { data: l } = await db.from('listings').select('name').eq('id', id).maybeSingle();
  const { data } = await db
    .from('bookings')
    .select('id,date,end_date,time,guests,status')
    .eq('listing_id', id)
    .neq('status', 'cancelled')
    .gte('date', new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10))
    .limit(1000);
  const now = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Pichea//Reservas//ES', `X-WR-CALNAME:${esc(`Pichea · ${l?.name || id}`)}`];
  for (const b of (data as { id: string; date: string; end_date: string | null; time: string | null; guests: number; status: string }[]) || []) {
    lines.push('BEGIN:VEVENT', `UID:${b.id}@pichea`, `DTSTAMP:${now}`);
    if (b.time) {
      const [h, m] = b.time.split(':');
      lines.push(`DTSTART;TZID=America/Puerto_Rico:${d8(b.date)}T${h}${m}00`, 'DURATION:PT1H');
    } else {
      lines.push(`DTSTART;VALUE=DATE:${d8(b.date)}`, `DTEND;VALUE=DATE:${d8(b.end_date || addDays(b.date, 1))}`);
    }
    lines.push(`SUMMARY:${esc(`${b.status === 'confirmed' ? 'Reservado' : 'Pendiente'} · ${b.guests} persona(s)`)}`, 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return new Response(lines.join('\r\n'), { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'no-store' } });
}
