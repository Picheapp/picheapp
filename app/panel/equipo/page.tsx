import SmartList from '@/components/panel/SmartList';
import Fold from '@/components/panel/Fold';
import { ActBtn, Chip, Empty, Kpis, Sec } from '@/components/Dash';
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
      <Sec><Kpis items={[{ label: 'Personas', value: new Set(team.map((t) => t.email)).size }, { label: 'Con cuenta', value: team.filter((t) => t.user_id).length }, { label: 'Invitaciones pendientes', value: team.filter((t) => !t.user_id).length }]} /></Sec>
      <Fold label="Añadir al equipo" hint="Dale acceso a alguien con su email" open={!team.length || Boolean(sp.error)}>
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
      </Fold>
      <Sec title="Equipo" last>
        {team.length === 0 ? (
          <Empty>Solo tú manejas tus negocios.</Empty>
        ) : (
          <SmartList className="dlist">
            {team.map((t) => (
              <div key={t.listing_id + t.email} className="drow">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b>{t.email}</b> <Chip status={t.user_id ? 'active' : 'pending'} label={t.user_id ? 'Con cuenta' : 'Invitado'} />
                  <div className="sub">
                    {name(t.listing_id)}
                  </div>
                </div>
                <ActBtn action={removeTeamMember} fields={{ listing_id: t.listing_id, email: t.email }} label="Quitar" kind="danger" />
              </div>
            ))}
          </SmartList>
        )}
      </Sec>
    </PanelShell>
  );
}
