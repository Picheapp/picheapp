import { ActBtn, Empty, Sec } from '@/components/Dash';
import { db, requireSession } from '@/lib/auth';
import { myListings } from '@/lib/panel';
import { addResource, resourceAction } from '@/app/actions/pro';
import PanelShell, { ListingSelect } from '../PanelShell';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Recursos — Pichea' };

type R = { id: string; listing_id: string; name: string; kind: string; active: boolean };
const KIND: Record<string, string> = { persona: '🧑 Persona', sala: '🚪 Sala / espacio', equipo: '🛠️ Equipo' };

export default async function Recursos({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const se = await requireSession('/panel/recursos');
  const listings = await myListings(se);
  const c = db();
  let rows: R[] = [];
  if (c && listings.length) {
    const { data } = await c.from('resources').select('id,listing_id,name,kind,active').in('listing_id', listings.map((l) => l.id)).order('sort');
    rows = (data as R[]) || [];
  }
  const name = (id: string) => listings.find((l) => l.id === id)?.name || '';
  return (
    <PanelShell se={se} tab="recursos" subtitle="Empleados, salas o equipo que se reservan" ok={sp.ok ? 'Recurso añadido.' : null} error={sp.error ? 'Escribe un nombre.' : null} empty={!listings.length}>
      <Sec title="Añadir recurso">
        <p className="sub" style={{ marginTop: 0 }}>
          Cada recurso tiene su propio calendario. Si tienes 3 barberos, caben 3 citas a la misma hora y el cliente puede escoger con quién.
        </p>
        <form action={addResource} className="form panel">
          <ListingSelect listings={listings} />
          <div className="row gap-8">
            <div className="field" style={{ flex: 2 }}>
              <label htmlFor="rname">Nombre</label>
              <input id="rname" name="name" required maxLength={60} placeholder="Carlos, Sala 1, Kayak doble…" />
            </div>
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="kind">Tipo</label>
              <select id="kind" name="kind">
                <option value="persona">Persona</option>
                <option value="sala">Sala / espacio</option>
                <option value="equipo">Equipo</option>
              </select>
            </div>
          </div>
          <button className="cta" type="submit">
            Añadir
          </button>
        </form>
      </Sec>
      <Sec title="Tus recursos" last>
        {rows.length === 0 ? (
          <Empty>Sin recursos: una reserva por horario.</Empty>
        ) : (
          <div className="dlist">
            {rows.map((r) => (
              <div key={r.id} className="drow">
                <div style={{ flex: 1 }}>
                  <b>{r.name}</b>
                  <div className="sub">
                    {KIND[r.kind] || r.kind} · {name(r.listing_id)} {r.active ? '' : '· pausado'}
                  </div>
                </div>
                <ActBtn action={resourceAction} fields={{ id: r.id, action: 'toggle' }} label={r.active ? 'Pausar' : 'Activar'} kind="ghost" />
                <ActBtn action={resourceAction} fields={{ id: r.id, action: 'delete' }} label="Borrar" kind="red" />
              </div>
            ))}
          </div>
        )}
      </Sec>
    </PanelShell>
  );
}
