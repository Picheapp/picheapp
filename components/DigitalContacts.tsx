'use client';
import { useActionState, useState } from 'react';
import { exchange, addLead, changeLead, scanContact } from '@/app/actions/digital-card';
import { contactCSV, stages, type Lead } from '@/lib/digital-card';
import { formatContact } from '@/lib/connect-card';
import css from './digital.module.css';

function fields(data: Record<string, string>, staff: boolean) {
  return (
    <>
      {['name', 'company', ...(staff ? ['job'] : []), 'email', 'phone'].map((k) => (
        <label key={k}>
          {
            (
              {
                name: 'Nombre',
                company: 'Empresa',
                job: 'Puesto',
                email: 'Correo',
                phone: 'Teléfono',
              } as Record<string, string>
            )[k]
          }
          <input
            type={k === 'email' ? 'email' : k === 'phone' ? 'tel' : 'text'}
            name={k}
            defaultValue={data[k]}
            maxLength={k === 'email' ? 254 : k === 'phone' ? 40 : 100}
            required={k === 'name'}
          />
        </label>
      ))}
      <small>Incluye al menos un teléfono o correo.</small>
    </>
  );
}
export function Exchange({ card, company }: { card: string; company: string }) {
  const [status, send, pending] = useActionState(exchange, '');
  return (
    <details className={css.fold}>
      <summary>Compartir mis datos con {company}</summary>
      {status === 'Enviado' ? (
        <p role="status">¡Listo! Compartiste tus datos con {company}.</p>
      ) : (
        <form className={css.box} action={send}>
          <input name="card" type="hidden" value={card} />
          <input name="address2" hidden tabIndex={-1} autoComplete="off" />
          {fields({}, false)}
          <label className={css.check}>
            <input type="checkbox" name="consent" value="yes" required />
            Autorizo a {company} a guardar mis datos y contactarme sobre esta solicitud.
          </label>
          <button disabled={pending} className={css.primary}>
            {pending ? 'Enviando…' : 'Enviar mis datos'}
          </button>
          <span role="status">{status}</span>
        </form>
      )}
    </details>
  );
}
function LeadEditor({ row, id }: { row: Lead; id: string }) {
  const [status, save, busy] = useActionState(changeLead, '');
  const vcf = formatContact({
    name: row.name,
    company: row.company || undefined,
    role: row.job || undefined,
    email: row.email || undefined,
    telephone: row.phone || undefined,
  });
  return (
    <details>
      <summary>
        {row.name} · {stages[row.stage]} {row.follow_up && ' · ' + row.follow_up}
      </summary>
      <small>
        {[
          row.company,
          row.job,
          row.source === 'exchange' ? 'Tarjeta pública' : row.source === 'scan' ? 'Escáner' : 'Manual',
        ]
          .filter(Boolean)
          .join(' · ')}
      </small>
      {row.phone && <a href={'tel:' + row.phone}>{row.phone}</a>}
      {row.email && <a href={'mailto:' + encodeURIComponent(row.email).replace('%40', '@')}>{row.email}</a>}
      <a href={'data:text/vcard;charset=utf-8,' + encodeURIComponent(vcf)} download="contacto.vcf">
        Guardar en Contactos
      </a>
      <form action={save}>
        <input type="hidden" name="listing_id" value={id} />
        <input type="hidden" name="id" value={row.id} />
        <label>
          Etapa
          <select name="stage" defaultValue={row.stage}>
            {Object.entries(stages).map(([key, v]) => (
              <option key={key} value={key}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          Próximo seguimiento
          <input type="date" name="follow_up" defaultValue={row.follow_up || ''} />
        </label>
        <label>
          Notas internas
          <textarea name="notes" maxLength={1000} defaultValue={row.notes || ''} />
        </label>
        <div className={css.grid}>
          <button disabled={busy}>Actualizar</button>
          <button
            name="remove"
            value="yes"
            disabled={busy}
            onClick={(e) => {
              if (!confirm('¿Eliminar este contacto?')) e.preventDefault();
            }}
          >
            Eliminar
          </button>
        </div>
        <span role="status">{status}</span>
      </form>
    </details>
  );
}
export default function DigitalContacts({ id, rows }: { id: string; rows: Lead[] }) {
  const [data, set] = useState<Record<string, string>>({}),
    [note, msg] = useState(''),
    [busy, wait] = useState(false),
    [search, filter] = useState('');
  const [status, save, pending] = useActionState(async (prev: string, f: FormData) => {
    const result = await addLead(prev, f);
    if (result === 'Guardado') {
      set({});
      msg('');
    }
    return result;
  }, '');
  async function scan(file?: File) {
    if (!file) return;
    if (file.size > 3000000) {
      msg('La imagen debe pesar menos de 3 MB.');
      return;
    }
    const f = new FormData();
    f.set('listing_id', id);
    f.set('image', file);
    wait(true);
    try {
      const found = await scanContact(f);
      if (found) set(found);
      msg(found ? 'Revisa los datos antes de guardar.' : 'No se pudo leer. Escribe los datos manualmente.');
    } catch {
      msg('No se pudo escanear. Puedes completar los campos.');
    } finally {
      wait(false);
    }
  }
  const visible = rows.filter((x) =>
    [x.name, x.company, x.phone, x.email].join(' ').toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <section className={css.box}>
      <h3>Digital Card · Contactos ({rows.length})</h3>
      <details>
        <summary>Escanear tarjeta o credencial · Añadir contacto</summary>
        <p>
          Con permiso del titular, selecciona una foto para procesarla con Pichea AI. Revisa los datos antes
          de guardarlos.
        </p>
        <label>
          Foto o cámara · JPG, PNG o WebP
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={busy || pending}
            onChange={(e) => {
              void scan(e.currentTarget.files?.[0]);
              e.currentTarget.value = '';
            }}
          />
        </label>
        <span role="status">{busy ? 'Leyendo imagen…' : note}</span>
        <form action={save} key={JSON.stringify(data)}>
          <input type="hidden" name="listing_id" value={id} />
          <input
            type="hidden"
            name="source"
            value={data.name || data.email || data.phone ? 'scan' : 'manual'}
          />
          {fields(data, true)}
          <label className={css.check}>
            <input type="checkbox" name="consent" required value="yes" />
            Tengo autorización para guardar este contacto.
          </label>
          <button className={css.primary} disabled={pending || busy}>
            Guardar en el CRM
          </button>
          <span role="status">{status}</span>
        </form>
      </details>
      {!!rows.length && (
        <>
          <input
            aria-label="Buscar contactos"
            placeholder="Buscar por nombre, empresa, teléfono o correo"
            value={search}
            onChange={(e) => filter(e.target.value)}
          />
          <button
            disabled={!visible.length}
            onClick={() => {
              const link = document.createElement('a');
              link.href = URL.createObjectURL(
                new Blob([contactCSV(visible)], { type: 'text/csv;charset=utf-8' }),
              );
              link.download = 'Digital-Card.csv';
              link.click();
              setTimeout(() => URL.revokeObjectURL(link.href), 5000);
            }}
          >
            Exportar selección a CSV ({visible.length})
          </button>
          {rows.length === 1000 && <small>Se muestran los últimos 1,000 contactos.</small>}
          {visible.map((row) => (
            <LeadEditor key={row.id} row={row} id={id} />
          ))}
        </>
      )}
    </section>
  );
}
