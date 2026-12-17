import TopBar from '@/components/TopBar';
import { Notice } from '@/components/Dash';
import { db, requireSession } from '@/lib/auth';
import { createEvent } from '@/app/actions/more';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Nuevo evento — Pichea' };

export default async function NuevoEvento({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const se = await requireSession('/panel/evento');
  const c = db();
  const { data } = c ? await c.from('listings').select('id,name').eq('owner_id', se.user.id) : { data: [] };
  const mine = (data as { id: string; name: string }[]) || [];
  return (
    <>
      <TopBar title="Nuevo evento" back="/panel?tab=eventos" />
      {error && <Notice kind="err">Escribe el nombre y la fecha del evento.</Notice>}
      <section className="section" style={{ paddingBottom: 28 }}>
        <form action={createEvent} className="form">
          <div className="field">
            <label htmlFor="title">Nombre del evento</label>
            <input id="title" name="title" required maxLength={140} placeholder="Ej: Noche de salsa en la playa" />
          </div>
          <div className="field">
            <label htmlFor="starts_at">Fecha y hora</label>
            <input id="starts_at" name="starts_at" type="datetime-local" required />
          </div>
          <div className="row gap-8">
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="venue">Lugar</label>
              <input id="venue" name="venue" maxLength={140} />
            </div>
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="town">Pueblo</label>
              <input id="town" name="town" maxLength={80} />
            </div>
          </div>
          <div className="row gap-8">
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="price">Precio ($, 0 = gratis)</label>
              <input id="price" name="price" inputMode="decimal" defaultValue="0" />
            </div>
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="capacity">Capacidad</label>
              <input id="capacity" name="capacity" type="number" min={1} placeholder="Sin límite" />
            </div>
          </div>
          <div className="field">
            <label htmlFor="ticket_types">Tipos de boleto (opcional, uno por línea: nombre | precio | cupo)</label>
            <textarea id="ticket_types" name="ticket_types" rows={3} placeholder={'General | 20 | 200\nVIP | 50 | 40'} />
          </div>
          <div className="field">
            <label htmlFor="repeat_weeks">Repetir cada semana</label>
            <select id="repeat_weeks" name="repeat_weeks" defaultValue="1">
              <option value="1">No se repite</option>
              {[2, 3, 4, 6, 8, 12].map((n) => (
                <option key={n} value={n}>
                  {n} semanas seguidas
                </option>
              ))}
            </select>
          </div>
          {mine.length > 0 && (
            <div className="field">
              <label htmlFor="listing_id">Negocio organizador</label>
              <select id="listing_id" name="listing_id" defaultValue="">
                <option value="">—</option>
                {mine.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="field">
            <label htmlFor="ticket_url">Taquilla externa (opcional)</label>
            <input type="url" name="ticket_url" id="ticket_url" pattern="https://.+" maxLength={500} placeholder="https://…"/>
            <small>Si usas este enlace, el proveedor externo gestiona el cobro y los boletos.</small>
            <label htmlFor="description">Descripción</label>
            <textarea id="description" name="description" rows={4} maxLength={3000} />
          </div>
          <div className="field">
            <label htmlFor="foto">Flyer o foto</label>
            <input id="foto" name="foto" type="file" accept="image/*" />
          </div>
          <button className="cta" type="submit" style={{ height: 52, fontSize: 16 }}>
            Enviar evento
          </button>
        </form>
      </section>
    </>
  );
}
