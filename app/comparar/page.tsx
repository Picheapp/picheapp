import Link from 'next/link';
import TopBar from '@/components/TopBar';
import { Sec, Stars } from '@/components/Dash';
import { listingImage } from '@/components/ListingCard';
import { getListing } from '@/lib/db';
import { createAdminClient } from '@/lib/supabase/server';
import { money } from '@/lib/auth';
import { MODE_LABEL, type BookingMode } from '@/lib/booking';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Comparar negocios — Pichea' };

export default async function Comparar({ searchParams }: { searchParams: Promise<{ ids?: string }> }) {
  const { ids = '' } = await searchParams;
  const list = (await Promise.all(ids.split(',').filter(Boolean).slice(0, 3).map((id) => getListing(decodeURIComponent(id))))).filter((x) => x !== null);
  const db = createAdminClient();
  const rating: Record<string, { avg: number; n: number }> = {};
  if (db && list.length) {
    const { data } = await db.from('reviews').select('listing_id,rating').in('listing_id', list.map((l) => l.id)).eq('status', 'approved');
    for (const l of list) {
      const r = ((data as { listing_id: string; rating: number }[]) || []).filter((x) => x.listing_id === l.id);
      rating[l.id] = { n: r.length, avg: r.length ? r.reduce((a, b) => a + b.rating, 0) / r.length : 0 };
    }
  }
  const rows: [string, (l: (typeof list)[number]) => React.ReactNode][] = [
    ['Tipo', (l) => l.type],
    ['Pueblo', (l) => l.town],
    ['Calificación', (l) => (rating[l.id]?.n ? <><Stars n={rating[l.id].avg} size={12} /> {rating[l.id].avg.toFixed(1)} ({rating[l.id].n})</> : '—')],
    ['Verificado', (l) => (l.verified ? '✅' : '—')],
    ['Reservas', (l) => (l.bookable ? MODE_LABEL[(l.booking_mode as BookingMode) || 'day'].split(' (')[0] : 'No')],
    ['Precio', (l) => (l.price_day ? `${money(l.price_day)}/noche` : l.price_from ? `desde ${money(l.price_from)}` : '—')],
    ['Extras', (l) => (l.extras?.length ? l.extras.map((x) => x.name).join(', ') : '—')],
    ['Horario', (l) => <span style={{ whiteSpace: 'pre-line' }}>{l.hours || '—'}</span>],
    ['Teléfono', (l) => l.phone || '—'],
  ];
  return (
    <>
      <TopBar title="Comparar" back="/explorar" />
      <Sec last>
        {list.length < 2 ? (
          <div className="panel">
            <p>Toca “⇄ Comparar” en 2 o 3 negocios para verlos lado a lado.</p>
            <Link href="/explorar" className="cta" style={{ height: 46, fontSize: 15 }}>
              Explorar
            </Link>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 6, fontSize: 13, tableLayout: 'fixed', minWidth: 360 }}>
              <thead>
                <tr>
                  <th style={{ width: 84 }} />
                  {list.map((l) => {
                    const img = listingImage(l);
                    return (
                      <th key={l.id} style={{ textAlign: 'left', verticalAlign: 'top' }}>
                        <Link href={`/negocio/${l.id}`} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <div style={{ height: 70, borderRadius: 12, background: img ? `center/cover url(${img})` : l.bg }} />
                          <b style={{ fontSize: 13 }}>{l.name}</b>
                        </Link>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {rows.map(([label, fn]) => (
                  <tr key={label}>
                    <td style={{ fontWeight: 700, color: 'var(--muted)', verticalAlign: 'top' }}>{label}</td>
                    {list.map((l) => (
                      <td key={l.id} className="panel" style={{ padding: 8, borderRadius: 10, verticalAlign: 'top', display: 'table-cell' }}>
                        {fn(l)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Sec>
    </>
  );
}
