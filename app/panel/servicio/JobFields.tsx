import { isoToPrInputs } from '@/lib/fsm';
import type { Job } from '@/lib/fsm-data';

/** Campos de un trabajo, para crear o editar. */
export default function JobFields({ job, crew, idPrefix = 'j' }: { job?: Partial<Job>; crew: { email: string; label: string }[]; idPrefix?: string }) {
  const when = isoToPrInputs(job?.scheduled_at ?? null);
  const id = (k: string) => `${idPrefix}-${k}`;
  return (
    <>
      <div className="field">
        <label htmlFor={id('title')}>Trabajo</label>
        <input id={id('title')} name="title" required maxLength={140} defaultValue={job?.title || ''} placeholder="Ej.: Goteo debajo del fregadero" />
      </div>
      <div className="field">
        <label htmlFor={id('description')}>Detalles</label>
        <textarea id={id('description')} name="description" rows={3} maxLength={3000} defaultValue={job?.description || ''} placeholder="Qué pidió el cliente, materiales, acceso a la casa…" />
      </div>
      <div className="row gap-8" style={{ flexWrap: 'wrap' }}>
        <div className="field" style={{ flex: '2 1 200px' }}>
          <label htmlFor={id('customer_name')}>Cliente</label>
          <input id={id('customer_name')} name="customer_name" maxLength={120} defaultValue={job?.customer_name || ''} placeholder="Nombre o empresa" />
        </div>
        <div className="field" style={{ flex: '1 1 140px' }}>
          <label htmlFor={id('customer_phone')}>Teléfono</label>
          <input id={id('customer_phone')} name="customer_phone" type="tel" maxLength={30} defaultValue={job?.customer_phone || ''} placeholder="787-000-0000" />
        </div>
        <div className="field" style={{ flex: '1 1 180px' }}>
          <label htmlFor={id('customer_email')}>Email</label>
          <input id={id('customer_email')} name="customer_email" type="email" maxLength={120} defaultValue={job?.customer_email || ''} />
        </div>
      </div>
      <div className="row gap-8" style={{ flexWrap: 'wrap' }}>
        <div className="field" style={{ flex: '3 1 240px' }}>
          <label htmlFor={id('address')}>Dirección</label>
          <input id={id('address')} name="address" maxLength={300} defaultValue={job?.address || ''} placeholder="Calle, número, urbanización" />
        </div>
        <div className="field" style={{ flex: '1 1 140px' }}>
          <label htmlFor={id('town')}>Pueblo</label>
          <input id={id('town')} name="town" maxLength={80} defaultValue={job?.town || ''} placeholder="Bayamón" />
        </div>
      </div>
      <div className="row gap-8" style={{ flexWrap: 'wrap' }}>
        <div className="field" style={{ flex: '1 1 140px' }}>
          <label htmlFor={id('date')}>Fecha</label>
          <input id={id('date')} name="date" type="date" defaultValue={when.date} />
        </div>
        <div className="field" style={{ flex: '1 1 110px' }}>
          <label htmlFor={id('time')}>Hora</label>
          <input id={id('time')} name="time" type="time" defaultValue={when.time} />
        </div>
        <div className="field" style={{ flex: '1 1 110px' }}>
          <label htmlFor={id('duration_min')}>Duración</label>
          <select id={id('duration_min')} name="duration_min" defaultValue={String(job?.duration_min || 60)}>
            {[30, 60, 90, 120, 180, 240, 480].map((m) => (
              <option key={m} value={m}>
                {m < 60 ? `${m} min` : `${m / 60} h`}
              </option>
            ))}
          </select>
        </div>
        <div className="field" style={{ flex: '1 1 110px' }}>
          <label htmlFor={id('priority')}>Prioridad</label>
          <select id={id('priority')} name="priority" defaultValue={job?.priority || 'normal'}>
            <option value="normal">Normal</option>
            <option value="urgent">Urgente</option>
          </select>
        </div>
      </div>
      <div className="field">
        <label htmlFor={id('assigned_email')}>Técnico asignado</label>
        <select id={id('assigned_email')} name="assigned_email" defaultValue={job?.assigned_email || ''}>
          <option value="">Sin asignar</option>
          {crew.map((c) => (
            <option key={c.email} value={c.email}>
              {c.label}
            </option>
          ))}
          {job?.assigned_email && !crew.some((c) => c.email === job.assigned_email) && <option value={job.assigned_email}>{job.assigned_email}</option>}
        </select>
      </div>
    </>
  );
}
