import SubShell from '@/components/panel/SubShell';
import { notFound } from 'next/navigation';
import { Chip, Notice } from '@/components/Dash';
import { db, requireSession } from '@/lib/auth';
import { updateEventOccurrence } from '@/app/actions/event-occurrences';
import { EVENT_UUID } from '@/lib/event-occurrence-input';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Editar fecha del evento — Pichea' };

const messages: Record<string, string> = {
  saved: 'Se actualizaron los boletos de esta fecha. Las demás fechas no cambiaron.',
  cancelled: 'Se canceló esta fecha. Las demás fechas no cambiaron.',
  closed: 'Esta fecha ya no se puede modificar.',
  active: 'No se canceló esta fecha: tiene boletos activos. Resuelve las reservas y cualquier pago pendiente antes de cancelarla. Pichea no hizo reembolsos.',
  capacity: 'El cupo no puede ser menor que la cantidad de boletos activos.',
  invalid: 'Revisa el precio y el cupo, o confirma la cancelación.',
  unavailable: 'No se pudo guardar el cambio. Recarga la página y verifica el estado antes de volver a intentarlo.',
};

function Fields({ prefix, price, capacity }: { prefix: string; price: number | null; capacity: number | null }) {
  return (
    <>
      {price !== null && <div className="field">
        <label htmlFor={prefix + '-price'}>Precio ($, 0 = gratis)</label>
        <input id={prefix + '-price'} name="price" type="number" inputMode="decimal" min="0" max="999999.99" step="0.01" required defaultValue={price} />
      </div>}
      <div className="field">
        <label htmlFor={prefix + '-capacity'}>Cupo</label>
        <input id={prefix + '-capacity'} name="capacity" type="number" min="1" max="1000000" step="1" defaultValue={capacity ?? ''} placeholder="Sin límite" />
      </div>
    </>
  );
}

export default async function EditOccurrence({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ r?: string }> }) {
  const { id } = await params;
  if (!EVENT_UUID.test(id)) notFound();
  const se = await requireSession(`/panel/evento/${id}`);
  const c = db();
  if (!c) notFound();
  const { data: e } = await c.from('events').select('owner_id,series_id,title,starts_at,price,capacity,status').eq('id', id).maybeSingle();
  if (!e?.series_id || (e.owner_id !== se.user.id && !se.isAdmin)) notFound();
  const { r } = await searchParams;
  const types = await c.from('ticket_types').select('id,name,price,capacity').eq('event_id', id).order('sort');
  const canEdit = ['pending', 'approved'].includes(e.status) && new Date(e.starts_at).getTime() > Date.now();
  const when = new Intl.DateTimeFormat('es-PR', { dateStyle: 'full', timeStyle: 'short', timeZone: 'America/Puerto_Rico' }).format(new Date(e.starts_at));
  return (
    <SubShell base="/panel" tab="eventos" title="Editar solo esta fecha" subtitle={e.title} back={se.isAdmin ? '/admin?tab=eventos' : '/panel?tab=eventos'}>
      <section className="section" style={{ paddingBottom: 28 }}>
        <div className="row gap-8"><time dateTime={e.starts_at}>{when}</time><Chip status={e.status} /></div>
        {r && Object.hasOwn(messages, r) && <Notice kind={r === 'saved' || r === 'cancelled' ? undefined : 'err'}>{messages[r]}</Notice>}
        {types.error && <Notice kind="err">No se pudieron consultar los tipos de boleto. Recarga antes de hacer cambios.</Notice>}
        {canEdit && !types.error && (
          <>
            <p>Los cambios solo aplican a esta fecha. Los boletos existentes conservan su precio.</p>
            <form className="form panel" action={updateEventOccurrence}>
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="action" value={types.data.length > 0 ? 'capacity' : 'edit'} />
              <h2>Cupo total de esta fecha</h2>
              <Fields prefix="total" price={types.data.length > 0 ? null : Number(e.price)} capacity={e.capacity} />
              <button className="cta" type="submit">Guardar {types.data.length > 0 ? 'cupo total' : 'precio y cupo'}</button>
            </form>
            {types.data.map((t) => (
              <form className="form panel" key={t.id} action={updateEventOccurrence}>
                <input type="hidden" name="id" value={id} />
                <input type="hidden" name="action" value="edit" />
                <input type="hidden" name="ticket_type" value={t.id} />
                <h2>{t.name}</h2>
                <Fields prefix={t.id} price={Number(t.price)} capacity={t.capacity} />
                <button className="cta" type="submit">Guardar cambios en {t.name}</button>
              </form>
            ))}
            <details className="panel">
              <summary>Cancelar solo esta fecha</summary>
              <form className="form" action={updateEventOccurrence}>
                <input type="hidden" name="id" value={id} />
                <input type="hidden" name="action" value="cancel" />
                <p>Solo se puede cancelar si esta fecha no tiene boletos activos. Esta acción no cancela boletos ni emite reembolsos.</p>
                <label><input type="checkbox" name="confirm" value="yes" required /> Confirmo que quiero cancelar solo esta fecha.</label>
                <button className="cta" type="submit">Confirmar cancelación</button>
              </form>
            </details>
          </>
        )}
      </section>
    </SubShell>
  );
}
