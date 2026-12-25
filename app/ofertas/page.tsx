import { NextStep } from '@/components/NextStep';
import { publicUrl, siteSections } from '@/lib/public-sections';
import Link from 'next/link';
import TopBar from '@/components/TopBar';
import { Empty, Sec } from '@/components/Dash';
import BrowseActionCard from '@/components/BrowseActionCard';
import { liveDeals, savePct } from '@/lib/deals';
import { db, fdate, getSession, money } from '@/lib/auth';
import { dealBookingRequirement, isVoucherExpired, prOfferDeadline } from '@/lib/browse-offers';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Ofertas y cupones en Puerto Rico — Pichea', description: siteSections.find(s => s.path === '/ofertas')?.description, alternates: { canonical: publicUrl('/ofertas') } };

type Mine = { code: string; status: string; qty: number; created_at: string; deals: { title: string; price: number; redeem_until: string | null } | null };
type FreeOffer = { id: string; listing_id: string; percent: number; title: string | null; expires: string | null; max_uses: number | null; uses: number; listings: { name: string; town: string; photo_url: string | null } | null };
type FreePass = { code: string; redeemed_at: string | null; coupons: { title: string | null; percent: number; expires: string | null } | null };

export default async function Ofertas() {
  const [{ deals }, se] = await Promise.all([liveDeals({ limit: 80 }), getSession()]);
  let mine: Mine[] = [];
  let free: FreeOffer[] = [];
  let freePasses: FreePass[] = [];
  const c = db();
  if (c) {
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Puerto_Rico' }).format(new Date());
    const [market, paid, coupons] = await Promise.all([
      c.from('coupons').select('id,listing_id,percent,title,expires,max_uses,uses,listings!inner(name,town,photo_url)').eq('public', true).eq('active', true).eq('listings.status', 'approved').or('expires.is.null,expires.gte.' + today).order('expires', { ascending: true, nullsFirst: false }).limit(80),
      se ? c.from('deal_vouchers').select('code,status,qty,created_at,deals(title,price,redeem_until)').eq('user_id', se.user.id).in('status', ['paid', 'pending', 'redeemed']).order('created_at', { ascending: false }).limit(20) : null,
      se ? c.from('coupon_claims').select('code,redeemed_at,coupons(title,percent,expires)').eq('user_id', se.user.id).order('created_at', { ascending: false }).limit(20) : null,
    ]);
    free = ((market.data as unknown as FreeOffer[]) || []).filter(o => o.listings && Number(o.percent) > 0 && (!o.max_uses || o.uses < o.max_uses));
    mine = (paid?.data as unknown as Mine[]) || [];
    freePasses = (coupons?.data as unknown as FreePass[]) || [];
  }
  return (
    <>
      <TopBar title="Ofertas" />
      <div id="mis-pases" style={{scrollMarginTop:100}}/><Sec title="Mis pases">
        <p className="sub">Aquí encuentras el QR de tus cupones guardados y ofertas compradas.</p>
        {!se ? <Link href="/entrar?next=%2Fofertas" className="pill-btn">Inicia sesión para ver tus pases</Link> : null}
        {se && !mine.length && !freePasses.length && <p className="sub">Todavía no tienes pases guardados.</p>}
        <div className="list">
          {mine.map(m => {
            const label = m.status === 'redeemed' ? 'Usada' : m.status === 'pending' ? 'Pago pendiente' : isVoucherExpired(m.deals?.redeem_until) ? 'Vencida' : 'Lista para canjear';
            return <Link key={m.code} href={'/mi-oferta/' + m.code} className="drow">
              <div className="top"><span className="t">{m.deals?.title || 'Oferta Pichea'}</span><span className="m">{label}</span></div>
              <span className="m">{m.qty} × {money(m.deals?.price)} · {fdate(m.created_at)}{m.deals?.redeem_until ? ' · úsala hasta ' + prOfferDeadline(m.deals.redeem_until) : ''}</span>
              <span className="m">{label === 'Lista para canjear' ? 'Abrir pase QR →' : 'Ver estado →'}</span>
            </Link>;
          })}
          {freePasses.map(m => {
            const label = m.redeemed_at ? 'Usado' : isVoucherExpired(m.coupons?.expires) ? 'Vencido' : 'Listo para canjear';
            return <Link key={m.code} href={'/cupon/' + m.code} className="drow">
              <div className="top"><span className="t">{m.coupons?.title || 'Cupón Pichea'}</span><span className="m">{label}</span></div>
              <span className="m">{m.coupons?.percent ? m.coupons.percent + '% de descuento · ' : ''}{label === 'Listo para canjear' ? 'Abrir pase QR →' : 'Ver estado →'}</span>
            </Link>;
          })}
        </div>
      </Sec>
      {free.length > 0 && <Sec title="Cupones gratis"><div id="cupones-gratis" style={{scrollMarginTop:150}}/>
        <p className="sub">Guardar el cupón no cuesta nada. El descuento aplica a la compra en el negocio, según sus condiciones.</p>
        <div className="list">{free.map(o => <BrowseActionCard key={o.id} kind="offer" href={'/negocio/' + o.listing_id + '#ofertas'} title={o.title || o.percent + '% de descuento'} photo={o.listings?.photo_url} town={[o.listings?.name, o.listings?.town].filter(Boolean).join(' · ')} price="Cupón gratis" status={[o.percent + '% de descuento', o.expires && 'Hasta el ' + prOfferDeadline(o.expires)].filter(Boolean).join(' · ')} action="Ver y guardar cupón" />)}</div>
      </Sec>}
      <Sec title="Ofertas para comprar" last>
        {!deals.length ? <NextStep title="No hay ofertas de pago por ahora" hint={free.length?'Puedes guardar los cupones gratis de arriba y ver el QR en Mis pases.':'Explora negocios cerca de ti o vuelve más tarde para ver las nuevas ofertas.'} actions={[[free.length?'Cupones gratis':'Ver mapa',free.length?'#cupones-gratis':'/mapa'],['Explorar','/explorar'],['Publicar oferta','/panel/ofertas']]} /> : <div className="list">
          {deals.map(d => {
            const booking = dealBookingRequirement(d.terms);
            const pct = savePct(d);
            return <BrowseActionCard key={d.id} kind="offer" href={'/ofertas/' + d.id} title={d.title} photo={d.photo_url || d.listings?.photo_url} town={[d.listings?.name, d.listings?.town].filter(Boolean).join(' · ')} price={money(d.price)} badge={pct ? pct + '% de descuento' : undefined} status={['A la venta hasta ' + prOfferDeadline(d.ends_at), booking === 'required' && 'Requiere reserva'].filter(Boolean).join(' · ')} action="Ver y comprar" />;
          })}
        </div>}
      </Sec>
    </>
  );
}
