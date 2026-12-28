import SmartList from '@/components/panel/SmartList';
import Fold from '@/components/panel/Fold';
import { ActBtn, Chip, Empty, Kpis, Sec } from '@/components/Dash';
import { db, requireSession } from '@/lib/auth';
import { myListings } from '@/lib/panel';
import { addResource, resourceAction } from '@/app/actions/pro';
import { saveResourceSchedule } from './schedule-action';
import { readSchedule } from '@/lib/resource-schedule';
import PanelShell, { ListingSelect } from '../PanelShell';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Recursos — Pichea' };

type R = { id: string; listing_id: string; name: string; kind: string; active: boolean; booking_schedule?: unknown };
const KIND: Record<string, string> = { persona: '🧑 Persona', sala: '🚪 Sala / espacio', equipo: '🛠️ Equipo' };

export default async function Recursos({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; listing?: string }> }) {
  const sp = await searchParams;
  const se = await requireSession('/panel/recursos');
  const listings = await myListings(se);
  const c = db();
  let rows: R[] = [];
  let schedulesReady = false;
  const adminListing = (sp.listing || '').trim();
  if (c && se.isAdmin && adminListing && adminListing.length <= 100 && !listings.some(l => l.id === adminListing)) {
    const { data } = await c.from('listings').select('id,name,owner_id,booking_mode').eq('id', adminListing).maybeSingle();
    if (data) listings.push(data as typeof listings[number]);
  }
  const allowed = new Set<string>();
  if (c && listings.length) {
    const {data} = await c.from('listings').select('id,owner_id').eq('booking_mode','slot').in('id',listings.map(l=>l.id));
    for (const l of data || []) if (se.isAdmin || l.owner_id===se.user.id) allowed.add(l.id);
  }
  if (c && listings.length) {
    const ids = listings.map(l => l.id);
    const scheduleRows = await c.from('resources').select('id,listing_id,name,kind,active,booking_schedule').in('listing_id', ids).order('sort');
    schedulesReady = !scheduleRows.error;
    const { data } = schedulesReady ? scheduleRows : await c.from('resources').select('id,listing_id,name,kind,active').in('listing_id', ids).order('sort');
    rows = (data as R[]) || [];
  }
  const name = (id: string) => listings.find((l) => l.id === id)?.name || '';
  return (
    <PanelShell se={se} tab="recursos" subtitle="Empleados, salas o equipo que se reservan" ok={sp.ok === 'horario' ? 'Horario guardado.' : sp.ok ? 'Recurso añadido.' : null} error={sp.error === 'horario' ? 'Verifica las horas y la fecha.' : sp.error === 'permiso' ? 'No tienes permiso para editar ese horario.' : sp.error === 'guardar' ? 'No se guardó el horario. Actualiza y vuelve a intentar.' : sp.error ? 'Verifica los datos del recurso.' : null} empty={!listings.length}>
      <Sec><Kpis items={[{ label: 'Activos', value: rows.filter((r) => r.active).length }, { label: 'Personas', value: rows.filter((r) => r.kind === 'persona').length }, { label: 'Salas y equipo', value: rows.filter((r) => r.kind !== 'persona').length }, { label: 'Pausados', value: rows.filter((r) => !r.active).length }]} /></Sec>
      <Fold label="Añadir recurso" hint="Personal, salas o equipo que se reserva" open={!rows.length || Boolean(sp.error)}>
        <p className="sub" style={{ marginTop: 0 }}>
          Añade personal, salas o equipo para que los clientes puedan seleccionar quién o qué reservar.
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
      </Fold>
      <Sec title="Tus recursos" last>
        {rows.length === 0 ? (
          <Empty>Sin recursos: una reserva por horario.</Empty>
        ) : (
          <SmartList className="dlist">
            {rows.map((r) => (
              <div key={r.id}><div className="drow">
                <div style={{ flex: 1 }}>
                  <b>{r.name}</b> <Chip status={r.active ? 'active' : 'cancelled'} label={r.active ? 'Activo' : 'Pausado'} />
                  <div className="sub">
                    {KIND[r.kind] || r.kind} · {name(r.listing_id)}
                  </div>
                </div>
                <ActBtn action={resourceAction} fields={{ id: r.id, action: 'toggle' }} label={r.active ? 'Pausar' : 'Activar'} kind="ghost" />
                <ActBtn action={resourceAction} fields={{ id: r.id, action: 'delete' }} label="Borrar" kind="danger" />
              </div>
              {schedulesReady && allowed.has(r.listing_id) && <ScheduleForm resource={r} />}
              </div>
            ))}
          </SmartList>
        )}
      </Sec>
    </PanelShell>
  );
}

const DAYS=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
function ScheduleForm({resource}:{resource:R}) {
  const s=readSchedule(resource.booking_schedule);
  return <details className="panel" style={{padding:12}}>
    <summary>Horario de citas y bloqueos · {s?.week ? 'Personalizado' : 'Horario del negocio'}</summary>
    <form action={saveResourceSchedule} className="form">
      <input type="hidden" name="id" value={resource.id}/>
      <p className="sub">Los bloqueos no cancelan reservas existentes.</p>
      <label><input type="checkbox" name="custom" defaultChecked={Boolean(s?.week)}/> Usar horario personalizado</label>
      <fieldset><legend>Horario semanal</legend>
        {DAYS.map((d,i)=><div key={d} style={{display:'flex',flexWrap:'wrap',alignItems:'center',gap:8,padding:'6px 0'}}>
          <label><input type="checkbox" name={`open_${i}`} defaultChecked={s?.week ? Boolean(s.week[i]) : i>0&&i<6}/> {d}</label>
          <input type="time" name={`start_${i}`} aria-label={d+' desde'} defaultValue={s?.week?.[i]?.start || '09:00'}/>
          <input type="time" name={`end_${i}`} aria-label={d+' hasta'} defaultValue={s?.week?.[i]?.end || '17:00'}/>
        </div>)}
      </fieldset>
      <fieldset><legend>Bloqueos</legend>
        <p className="sub">Deja las horas en blanco para bloquear el día completo.</p>
        {s?.blocks.map((b,i)=><label key={i} style={{display:'block'}}><input type="checkbox" name={`remove_${i}`}/> Quitar {b.date} · {b.start ? b.start+' a '+b.end : 'Todo el día'}</label>)}
        <label>Fecha <input name="block_date" type="date"/></label>
        <label>Desde <input name="block_start" type="time"/></label>
        <label>Hasta <input name="block_end" type="time"/></label>
      </fieldset>
      <button className="cta">Guardar horario</button>
    </form>
  </details>;
}
