import { notFound, redirect } from 'next/navigation';
import SubShell from '@/components/panel/SubShell';
import { db, requireSession } from '@/lib/auth';
import { updateListing } from '@/app/actions/more';
import { MODE_LABEL, type BookingMode } from '@/lib/booking';
import { canManage } from '@/lib/team';
import { DAY_NAMES, WEEK_ORDER, weekOf } from '@/lib/hours';
import { FEATURES } from '@/lib/features';
import { AreaIcon, BusinessFormArea, BusinessFormHint } from '@/app/publicar/BusinessFormArea';
import styles from '@/app/publicar/business-form-mobile.module.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Editar negocio — Pichea' };

export default async function Editar({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const se = await requireSession(`/panel/editar/${id}`);
  const c = db();
  if (!c) notFound();
  const { data: l } = await c.from('listings').select('*').eq('id', id).maybeSingle();
  if (!l) notFound();
  if (!(await canManage(id, se))) redirect('/panel');
  const week = weekOf(l);
  const F = ({ name, label, value, type = 'text', ph, max = 200 }: { name: string; label: string; value?: string | number | null; type?: string; ph?: string; max?: number }) => (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <input id={name} name={name} type={type} defaultValue={value ?? ''} placeholder={ph} maxLength={max} />
    </div>
  );
  return (
    <SubShell base="/panel" tab="negocios" title="Editar negocio" subtitle={l.name} back="/panel?tab=negocios"><div className={styles.page} data-pichea-light-mobile>
      <section className="section" style={{ paddingBottom: 28 }}>
        <form action={updateListing} className={`form ${styles.mobileForm}`}>
          <input type="hidden" name="id" value={id} />
          <BusinessFormArea area="datos" title="Datos del negocio">
            <F name="name" label="Nombre" value={l.name} max={120} />
            <div className="field">
              <label htmlFor="about">Descripción</label>
              <textarea id="about" name="about" rows={5} maxLength={2000} defaultValue={l.about || ''} />
            </div>
          </BusinessFormArea>
          <BusinessFormHint area="media" title="Tu foto de primera impresión">Sube una imagen clara del local, el equipo o el servicio. Si no eliges otra, se queda la actual.</BusinessFormHint>
          <BusinessFormArea area="media" title="Foto de portada">
            <div className="field">
              <label htmlFor="foto">Foto principal {l.photo_url ? '(sube otra para cambiarla)' : ''}</label>
              <input id="foto" name="foto" type="file" accept="image/*" />
            </div>
          </BusinessFormArea>
          <BusinessFormArea area="contacto" title="Contacto">
            <div className={`row gap-8 ${styles.wrapRow}`}>
              <div style={{ flex: 1 }}>
                <F name="phone" label="Teléfono" value={l.phone} type="tel" max={30} />
              </div>
              <div style={{ flex: 1 }}>
                <F name="whatsapp" label="WhatsApp" value={l.whatsapp} type="tel" max={30} />
              </div>
            </div>
          </BusinessFormArea>
          <BusinessFormArea area="ubicacion" title="Ubicación">
            <F name="address" label="Dirección" value={l.address} />
            <F name="town" label="Pueblo" value={l.town} max={80} />
          </BusinessFormArea>
          <BusinessFormHint area="horario" title="Si cambió tu horario, actualízalo aquí">Marca Cerrado en los días que no abres. Usa 24 h solo si el negocio opera todo el día.</BusinessFormHint>
          <fieldset className={`panel hours-edit ${styles.hours}`} data-form-area="horario">
            <legend><AreaIcon area="horario"/>Horario</legend>
            <p className="sub">Con esto tus clientes ven si estás abierto ahora. Deja vacío un día si no quieres mostrar horario, o márcalo Cerrado.</p>
            {WEEK_ORDER.map((d) => {
              const h = week ? week[d] : null;
              const all = Boolean(h && h[0] === '00:00' && h[1] === '24:00');
              return (
                <div key={d} className="hours-row">
                  <span className="hours-day">{DAY_NAMES[d]}</span>
                  <input type="time" name={`h_o_${d}`} defaultValue={h && !all ? h[0] : ''} aria-label={`${DAY_NAMES[d]}: abre`} />
                  <span className="sub">a</span>
                  <input type="time" name={`h_c_${d}`} defaultValue={h && !all ? (h[1] === '24:00' ? '23:59' : h[1]) : ''} aria-label={`${DAY_NAMES[d]}: cierra`} />
                  <label className="hours-x">
                    <input type="checkbox" name={`h_24_${d}`} defaultChecked={all} /> 24 h
                  </label>
                  <label className="hours-x">
                    <input type="checkbox" name={`h_x_${d}`} defaultChecked={Boolean(week && !h)} /> Cerrado
                  </label>
                </div>
              );
            })}
            {l.hours && !week ? <p className="sub">Antes tenías escrito: {l.hours}</p> : null}
          </fieldset>
          <BusinessFormArea area="redes" title="Web y video">
            <F name="website" label="Sitio web o Instagram" value={l.website} ph="https://" />
            <F name="video_url" label="Video de YouTube (sale en Pichea TV)" value={l.video_url} ph="https://youtube.com/…" max={300} />
          </BusinessFormArea>
          <BusinessFormArea area="media" title="Galería">
            <div className="field">
              <label htmlFor="galeria">Galería (hasta 12 fotos)</label>
              <input id="galeria" name="galeria" type="file" accept="image/*" multiple />
            </div>
            {(l.gallery as string[] | null)?.length ? (
              <div className="hscroll" style={{ gap: 8 }}>
                {(l.gallery as string[]).map((g) => (
                  <label key={g} style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, fontWeight: 600 }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={g} alt="" style={{ width: 96, height: 72, objectFit: 'cover', borderRadius: 10 }} />
                    <span>
                      <input type="checkbox" name="remove_photo" value={g} /> Quitar
                    </span>
                  </label>
                ))}
              </div>
            ) : null}

          </BusinessFormArea>
          <div className={`panel ${styles.subPanel}`} style={{ gap: 10 }} data-form-area="amenidades">
            <h3><AreaIcon area="amenidades"/>Amenidades</h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {FEATURES.map((f) => (
                <label key={f.slug} className="pill-btn" style={{ height: 34, display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                  <input type="checkbox" name="feature" value={f.slug} defaultChecked={((l.features as string[] | null) || []).includes(f.slug)} /> {f.icon} {f.label}
                </label>
              ))}
            </div>
          </div>

          <BusinessFormHint area="reservas" title="Evita reservas fuera de horario">Activa el límite de horario si solo atiendes citas mientras el negocio está abierto.</BusinessFormHint>
          <div className={`panel ${styles.subPanel}`} style={{ gap: 10 }} data-form-area="reservas">
            <h3><AreaIcon area="reservas"/>Reservas</h3>
            <label className="row gap-8" style={{ fontWeight: 700, fontSize: 14 }}>
              <input type="checkbox" name="limit_to_hours" defaultChecked={Boolean(l.limit_to_hours)} style={{ width: 20, height: 20 }} /> Limitar reservas al horario (bloquea días cerrados y horas fuera del horario)
            </label>
            <label className="row gap-8" style={{ fontWeight: 700, fontSize: 14 }}>
              <input type="checkbox" name="bookable" defaultChecked={l.bookable} style={{ width: 20, height: 20 }} /> Acepta reservas en la app
            </label>
            <div className="field">
              <label htmlFor="booking_mode">Tipo de reserva</label>
              <select id="booking_mode" name="booking_mode" defaultValue={l.booking_mode || 'day'}>
                {(Object.keys(MODE_LABEL) as BookingMode[]).map((m) => (
                  <option key={m} value={m}>
                    {MODE_LABEL[m]}
                  </option>
                ))}
              </select>
            </div>
            <div className={`row gap-8 ${styles.bookingRow}`}>
              <div className="field" style={{ flex: 1 }}>
                <label htmlFor="open_hour">Abre (hora)</label>
                <input id="open_hour" name="open_hour" type="number" min={0} max={23} defaultValue={l.open_hour ?? 9} />
              </div>
              <div className="field" style={{ flex: 1 }}>
                <label htmlFor="close_hour">Cierra (hora)</label>
                <input id="close_hour" name="close_hour" type="number" min={1} max={24} defaultValue={l.close_hour ?? 18} />
              </div>
              <div className="field" style={{ flex: 1 }}>
                <label htmlFor="slot_minutes">Cita (min)</label>
                <select id="slot_minutes" name="slot_minutes" defaultValue={String(l.slot_minutes ?? 60)}>
                  {[15, 30, 45, 60, 90, 120].map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <F name="price_from" label="Precio desde / por cita ($)" value={l.price_from} />
            <div className={`row gap-8 ${styles.wrapRow}`}>
              <div style={{ flex: 1 }}>
                <F name="price_day" label="Precio por noche/día ($)" value={l.price_day} />
              </div>
              <div style={{ flex: 1 }}>
                <F name="price_weekend" label="Vie/Sáb ($)" value={l.price_weekend} />
              </div>
            </div>
            <div className="field">
              <label htmlFor="extras">Extras opcionales (uno por línea: nombre - precio)</label>
              <textarea
                id="extras"
                name="extras"
                rows={3}
                maxLength={2000}
                defaultValue={((l.extras as { name: string; price: number }[] | null) || []).map((x) => `${x.name} - ${x.price}`).join('\n')}
                placeholder={'Limpieza - 40\nNevera con hielo - 15\nDecoración cumpleaños - 60'}
              />
            </div>
            <F name="ical_import" label="Calendario externo .ics (Airbnb, Booking, Google) para bloquear fechas" value={l.ical_import} ph="https://…/calendar.ics" max={500} />
            <span className="sub">Las horas se usan para citas. Precio por noche + fin de semana se usa en alquileres (botes, autos, casas).</span>
          </div>
          <button className="cta" type="submit" style={{ height: 52, fontSize: 16 }}>
            Guardar cambios
          </button>
        </form>
      </section>
    </div></SubShell>
  );
}
