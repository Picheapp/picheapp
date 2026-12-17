import TopBar from '@/components/TopBar';
import { db, money, requireSession } from '@/lib/auth';
import { checkinTicket } from '@/app/actions/more';
import QRScanner from '@/components/QRScanner';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Check-in — Pichea' };

const R: Record<string, { t: string; bg: string; fg: string }> = {
  ok: { t: '✅ Entrada válida', bg: '#EAF6EF', fg: '#1E6B3E' },
  cobrar: { t: 'Pago pendiente en la entrada', bg: '#FFF4D6', fg: '#8A5A00' },
  pendiente: { t: 'Primero confirma la reserva en tu agenda.', bg: '#FFF4D6', fg: '#8A5A00' },
  cambio: { t: 'No se registró la entrada. Vuelve a verificar el código.', bg: '#FDE2E4', fg: '#9B1C1C' },
  'ok-reserva': { t: '✅ Reserva válida — check-in hecho', bg: '#EAF6EF', fg: '#1E6B3E' },
  usado: { t: '⛔ Este boleto ya se usó', bg: '#FDE2E4', fg: '#9B1C1C' },
  cancelado: { t: '⛔ Boleto cancelado', bg: '#FDE2E4', fg: '#9B1C1C' },
  noexiste: { t: '⛔ Código no encontrado (o no es de tu evento)', bg: '#FDE2E4', fg: '#9B1C1C' },
};

export default async function Checkin({ searchParams }: { searchParams: Promise<{ r?: string; c?: string; n?: string }> }) {
  const sp = await searchParams;
  const se = await requireSession('/panel/checkin');
  const client = db();
  const {data: ticket} = client && sp.r === 'cobrar' && sp.c
    ? await client.from('tickets').select('code,amount,events(owner_id)').eq('code',sp.c).eq('status','reserved').maybeSingle()
    : {data:null};
  const event = ticket?.events as unknown as {owner_id:string} | null;
  const res = sp.r ? R[sp.r] : null;
  return (
    <>
      <TopBar title="Check-in de boletos" back="/panel?tab=eventos" />
      <section className="section" style={{ paddingBottom: 28 }}>
        {res && (
          <div className="info" style={{ background: res.bg, color: res.fg, fontWeight: 800, fontSize: 16 }}>
            {res.t}
            {sp.c ? ` · ${sp.c}` : ''}
            {sp.n ? ` · ${sp.n} persona(s)` : ''}
          </div>
        )}
        {ticket && (se.isAdmin || event?.owner_id === se.user.id) && <form action={checkinTicket} className="panel">
          <input type="hidden" name="code" value={ticket.code}/>
          <button className="cta" type="submit" name="cash" value="received">Recibí {money(Number(ticket.amount))} · Registrar entrada</button>
        </form>}
        <QRScanner />
        <form id="ticket-checkin-form" action={checkinTicket} className="form panel">
          <div className="field">
            <label htmlFor="code">Código del boleto</label>
            <input id="checkin-code" name="code" required autoCapitalize="characters" autoComplete="off" maxLength={20} placeholder="ABCD2345" style={{ fontSize: 22, letterSpacing: 3, textAlign: 'center', fontWeight: 800 }} />
          </div>
          <button className="cta" type="submit" style={{ height: 52, fontSize: 16 }}>
            Validar entrada
          </button>
        </form>
        <p className="sub">Escribe el código debajo del QR del cliente (boletos de eventos o reservas que empiezan con R).</p>
      </section>
    </>
  );
}
