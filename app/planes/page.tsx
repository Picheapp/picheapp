import Link from 'next/link';
import TopBar from '@/components/TopBar';
import { Notice, Sec } from '@/components/Dash';
import { db, getSession, getSettings, money } from '@/lib/auth';
import { hasStripe } from '@/lib/stripe';
import { buyPlan } from '@/app/actions/more';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Planes para negocios — Pichea' };

export default async function Planes({ searchParams }: { searchParams: Promise<{ sinpago?: string; error?: string; negocio?: string }> }) {
  const sp = await searchParams;
  const st = await getSettings();
  const se = await getSession();
  const c = db();
  let mine: { id: string; name: string; plan: string }[] = [];
  if (se && c) {
    const { data } = await c.from('listings').select('id,name,plan').eq('owner_id', se.user.id).eq('status', 'approved');
    mine = (data as typeof mine) || [];
  }
  const plans = [
    { key: 'free', name: 'Gratis', price: 0, perks: ['Perfil del negocio', 'Mensajes y reservas', 'Reseñas de clientes', 'Estadísticas básicas'] },
    { key: 'pro', name: 'Pro', price: Number(st.plan_pro_price), perks: ['Todo lo gratis', 'Sale como Destacado', 'Primero en búsquedas y categorías', 'Video en Pichea TV', 'Insignia ⭐ Recomendado'] },
    { key: 'premium', name: 'Premium', price: Number(st.plan_premium_price), perks: ['Todo lo de Pro', 'Banner en el inicio', 'Eventos y boletos sin comisión al negocio', 'Soporte prioritario', 'Contenido de Pichea Agency'] },
  ];
  return (
    <>
      <TopBar title="Planes para negocios" back="/panel" />
      {sp.sinpago && <Notice>Recibimos tu solicitud. Te contactamos para activarlo (ATH Móvil o tarjeta).</Notice>}
      {sp.error && <Notice kind="err">Escoge uno de tus negocios publicados.</Notice>}
      <Sec last>
        {plans.map((p) => (
          <div key={p.key} className="panel" style={p.key === 'pro' ? { borderColor: '#F52235', borderWidth: 2 } : undefined}>
            <div className="row between">
              <h3 style={{ fontSize: 20 }}>{p.name}</h3>
              <span className="price" style={{ fontSize: 22 }}>{p.price ? `${money(p.price)}/mes` : 'Gratis'}</span>
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, color: '#3a4556', fontSize: 14, lineHeight: 1.7 }}>
              {p.perks.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
            {p.key !== 'free' &&
              (!se ? (
                <Link href="/entrar?next=/planes" className="cta" style={{ height: 46, fontSize: 15 }}>
                  Entrar para escoger
                </Link>
              ) : mine.length === 0 ? (
                <Link href="/publicar" className="cta navy" style={{ height: 46, fontSize: 15 }}>
                  Primero publica o reclama tu negocio
                </Link>
              ) : (
                <form action={buyPlan} className="row gap-8">
                  <input type="hidden" name="plan" value={p.key} />
                  <div className="field" style={{ flex: 1 }}>
                    <select name="listing_id" defaultValue={sp.negocio || mine[0].id} aria-label="Negocio">
                      {mine.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                          {m.plan !== 'free' ? ` (${m.plan})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button className="cta" type="submit" style={{ height: 50, fontSize: 14, flex: '0 0 auto', padding: '0 16px' }}>
                    {hasStripe() ? 'Pagar' : 'Solicitar'}
                  </button>
                </form>
              ))}
          </div>
        ))}
        <p className="sub" style={{ textAlign: 'center' }}>Reclamar es gratis. La membresía se cobra al negocio. En las ventas por Stripe Connect, el cliente paga un 10 % adicional de servicio. Cada plan de pago dura 30 días. Puedes renovarlo cuando quieras.</p>
      </Sec>
    </>
  );
}
