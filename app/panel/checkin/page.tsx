import PanelShell from '../PanelShell';
import { requireSession } from '@/lib/auth';
import { checkinAny } from '@/app/actions/offers';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Check-in — Pichea' };

const R: Record<string, { t: string; bg: string; fg: string }> = {
  ok: { t: '✅ Entrada válida', bg: '#EAF6EF', fg: '#1E6B3E' },
  'ok-cobrar': { t: '✅ Entrada válida — COBRAR en la puerta (reserva sin pagar)', bg: '#FFF4D6', fg: '#8A5A00' },
  'ok-reserva': { t: '✅ Reserva válida — check-in hecho', bg: '#EAF6EF', fg: '#1E6B3E' },
  usado: { t: '⛔ Este boleto ya se usó', bg: '#FDE2E4', fg: '#9B1C1C' },
  cancelado: { t: '⛔ Boleto cancelado', bg: '#FDE2E4', fg: '#9B1C1C' },
  cupon: { t: '✅ Cupón válido — aplica el descuento', bg: '#EAF6EF', fg: '#1E6B3E' },
  'cupon-usado': { t: '⛔ Este cupón ya se usó', bg: '#FDE2E4', fg: '#9B1C1C' },
  oferta: { t: '✅ Oferta pagada válida — entrégala', bg: '#EAF6EF', fg: '#1E6B3E' },
  'oferta-usada': { t: '⛔ Esta oferta ya se usó', bg: '#FDE2E4', fg: '#9B1C1C' },
  'oferta-sin-pago': { t: '⛔ Esta oferta no está pagada', bg: '#FDE2E4', fg: '#9B1C1C' },
  'oferta-expirada': { t: '⛔ Esta oferta ya expiró para canjear', bg: '#FDE2E4', fg: '#9B1C1C' },
  noexiste: { t: '⛔ Código no encontrado (o no es de tu evento)', bg: '#FDE2E4', fg: '#9B1C1C' },
};

export default async function Checkin({ searchParams }: { searchParams: Promise<{ r?: string; c?: string; n?: string; p?: string }> }) {
  const sp = await searchParams;
  const se = await requireSession('/panel/checkin');
  const res = sp.r ? R[sp.r] : null;
  return (
    <PanelShell se={se} tab="eventos" title="Check-in y cupones" subtitle="Valida boletos, reservas, cupones y ofertas con el código del cliente">
      <section className="section">
        {res && (
          <div className="info" style={{ background: res.bg, color: res.fg, fontWeight: 800, fontSize: 16 }}>
            {res.t}
            {sp.c ? ` · ${sp.c}` : ''}
            {sp.n ? ` · ${sp.n} persona(s)` : ''}
            {sp.p ? ` · ${sp.p}% de descuento` : ''}
          </div>
        )}
        <form action={checkinAny} className="form panel">
          <div className="field">
            <label htmlFor="code">Código del boleto, reserva o cupón</label>
            <input id="code" name="code" required autoFocus autoCapitalize="characters" maxLength={20} placeholder="ABCD2345" style={{ fontSize: 22, letterSpacing: 3, textAlign: 'center', fontWeight: 800 }} />
          </div>
          <button className="cta" type="submit" style={{ height: 52, fontSize: 16 }}>
            Validar entrada
          </button>
        </form>
        <p className="sub">Escribe el código debajo del QR del cliente: boletos de eventos, reservas (empiezan con R), cupones (empiezan con CP) u ofertas pagadas (empiezan con OF). Cada cupón usado le da puntos Pichea al cliente.</p>
      </section>
    </PanelShell>
  );
}
