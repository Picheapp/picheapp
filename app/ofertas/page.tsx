import Link from 'next/link';
import TopBar from '@/components/TopBar';
import { Empty, Sec } from '@/components/Dash';
import DealCard from '@/components/DealCard';
import { liveDeals } from '@/lib/deals';
import { db, fdate, getSession, money } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Ofertas — Pichea', description: 'Ofertas de negocios de Puerto Rico: paga en Pichea y úsala con tu QR.' };

type Mine = { code: string; status: string; qty: number; created_at: string; deals: { title: string; price: number; redeem_until: string | null } | null };

export default async function Ofertas() {
  const [{ deals }, se] = await Promise.all([liveDeals({ limit: 80 }), getSession()]);
  let mine: Mine[] = [];
  const c = db();
  if (se && c) {
    const { data } = await c.from('deal_vouchers').select('code,status,qty,created_at,deals(title,price,redeem_until)').eq('user_id', se.user.id).in('status', ['paid', 'pending', 'redeemed']).order('created_at', { ascending: false }).limit(20);
    mine = (data as unknown as Mine[]) || [];
  }
  return (
    <>
      <TopBar title="Ofertas" />
      {mine.length > 0 && (
        <Sec title="Mis ofertas">
          <div className="list">
            {mine.map((m) => (
              <Link key={m.code} href={`/mi-oferta/${m.code}`} className="drow">
                <div className="top">
                  <span className="t">{m.deals?.title}</span>
                  <span className="m">{m.status === 'redeemed' ? 'Usada' : m.status === 'paid' ? 'Lista' : 'Pago pendiente'}</span>
                </div>
                <span className="m">
                  {m.qty} × {money(m.deals?.price)} · comprada {fdate(m.created_at)}
                  {m.deals?.redeem_until ? ` · úsala hasta ${fdate(m.deals.redeem_until)}` : ''}
                </span>
              </Link>
            ))}
          </div>
        </Sec>
      )}
      <Sec title="A la venta" last>
        {deals.length === 0 ? (
          <Empty cta={{ href: '/panel/ofertas', label: 'Vender una oferta' }}>Pronto vas a ver aquí ofertas de negocios de Puerto Rico. ¿Tienes un negocio? Crea tu oferta y véndela en Pichea.</Empty>
        ) : (
          <div className="deal-grid">
            {deals.map((d) => (
              <DealCard key={d.id} d={d} />
            ))}
          </div>
        )}
      </Sec>
    </>
  );
}
