import { ActBtn, Empty, Sec } from '@/components/Dash';
import { db, requireSession } from '@/lib/auth';
import { myListings } from '@/lib/panel';
import { addTeamMember, removeTeamMember } from '@/app/actions/pro';
import PanelShell, { ListingSelect } from '../PanelShell';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Equipo — Pichea' };

type T = { listing_id: string; email: string; user_id: string | null };

export default async function Equipo({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const se = await requireSession('/panel/equipo');
  const listings = await myListings(se);
  const c = db();
  let team: T[] = [];
  if (c && listings.length) {
    const { data } = await c.from('listing_team').select('listing_id,email,user_id').in('listing_id', listings.map((l) => l.id)).order('created_at');
    team = (data as T[]) || [];
  }
  const name = (id: string) => listings.find((l) => l.id === id)?.name || '';
  return (
    <PanelShell se={se} tab="equipo" subtitle="Personas que te ayudan a manejar tus negocios" ok={sp.ok ? 'Miembro añadido.' : null} error={sp.error ? 'Email no válido.' : null} empty={!listings.length}>
      <Sec title="Añadir al equipo">
        <p className="sub" style={{ marginTop: 0 }}>
          Pueden editar el perfil, confirmar reservas, manejar la tienda, cupones, recursos y anuncios. Si la persona aún no tiene cuenta, entra con ese email y ya tiene acceso.
        </p>
        <form action={addTeamMember} className="form panel">
          <ListingSelect listings={listings} />
          <div className="field">
            <label htmlFor="temail">Email</label>
            <input id="temail" name="email" type="email" required maxLength={120} placeholder="empleado@gmail.com" />
          </div>
          <button className="cta" type="submit">
            Añadir
          </button>
        </form>
      </Sec>
      <Sec title="Equipo" last>
        {team.length === 0 ? (
          <Empty>Solo tú manejas tus negocios.</Empty>
        ) : (
          <div className="dlist">
            {team.map((t) => (
              <div key={t.listing_id + t.email} className="drow">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b>{t.email}</b>
                  <div className="sub">
                    {name(t.listing_id)} · {t.user_id ? 'con cuenta' : 'invitado (sin cuenta aún)'}
                  </div>
                </div>
                <ActBtn action={removeTeamMember} fields={{ listing_id: t.listing_id, email: t.email }} label="Quitar" kind="red" />
              </div>
            ))}
          </div>
        )}
      </Sec>
    </PanelShell>
  );
}
