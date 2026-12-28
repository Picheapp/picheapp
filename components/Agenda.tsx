import { monthly, monthlyView } from '@/lib/agenda/membership';
import { view, pathFor } from '@/lib/agenda/server';
import { at, local, money, clock, minutes, type Staff, type Service } from '@/lib/agenda/core';
import { accountReady, verifyMerchant } from '@/lib/agenda/payment';
import { siteUrl } from '@/lib/stripe';
import { agendaAction } from '@/app/actions/agenda';
import { BookingForm } from './AgendaBooking';
import AgendaCalendar from './AgendaCalendar';
import css from './agenda.module.css';
import { agendaBrand } from '@/lib/agenda/branding';
import QRCode from 'qrcode';
export type AgendaParams = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ day?: string; error?: string; ok?: string; ref?: string; ajuste?: string; accion?: string }>;
};
const settingsAreas = [
  { key: 'reservas', name: 'Reservas', detail: 'Activación y cancelaciones', color: 'blue', icon: 'M4 6h16v14H4zM8 3v6m8-6v6M4 11h16' },
  { key: 'equipo', name: 'Equipo', detail: 'Profesionales y turnos', color: 'violet', icon: 'M4 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2m0-6a4 4 0 0 1 4 4v2M10 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6m6 0a3 3 0 0 1 0 6' },
  { key: 'servicios', name: 'Servicios', detail: 'Precios y duración', color: 'pink', icon: 'M4 8h16v12H4zM9 8V5h6v3M4 13h16m-9 0v2h2v-2' },
  { key: 'pagos', name: 'Pagos y caja', detail: 'Stripe, cierre y comisiones', color: 'teal', icon: 'M4 6h16v12H4zM4 10h16M7 15h4' },
  { key: 'clientes', name: 'Clientes y planes', detail: 'Contactos, paquetes y membresías', color: 'amber', icon: 'M5 4h14v16H5zM8 16c0-3 8-3 8 0m-4-9a2 2 0 1 0 0 4 2 2 0 0 0 0-4' },
  { key: 'compartir', name: 'Compartir', detail: 'Enlace, QR y Google', color: 'indigo', icon: 'M12 15V4m-4 4 4-4 4 4M5 12v8h14v-8' },
  { key: 'marca', name: 'Marca', detail: 'Color, logo y fotos', color: 'mint', icon: 'M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1-3.7 1 1 0 0 1 .5-1.8H17a4 4 0 0 0 4-4C21 6.8 17 3 12 3zM7 10h.01M10 6.9h.01M15 7h.01M17.5 10h.01' },
] as const;
const states: Record<string, string> = {
  done: 'Completada',
  confirmed: 'Confirmada',
  block: 'Bloqueo',
  hold: 'Esperando depósito',
  absent: 'Ausente',
};
function field(name: string, label: string, value: string | number = '', type = 'text', required = true) {
  return (
    <label>
      {label}
      <input
        name={name}
        type={type}
        defaultValue={value}
        step={type === 'number' ? '.01' : undefined}
        min={type === 'number' ? 0 : undefined}
        required={required}
      />
    </label>
  );
}
function flag(name: string, label: string, on = false) {
  return (
    <label>
      <input name={name} type="checkbox" defaultChecked={on} />
      {label}
    </label>
  );
}
export default async function Agenda({
  params,
  searchParams,
  admin = false,
}: AgendaParams & { admin?: boolean }) {
  const { id } = await params,
    sp = await searchParams;
  let day = local(new Date()).slice(0, 10);
  try {
    if (sp.day && typeof sp.day === 'string') {
      at(sp.day, '12:00');
      day = sp.day;
    }
  } catch {}
  const {
    merchant,
    uid,
    l,
    owner,
    staff,
    items,
    settings,
    visits,
    stats,
    receipts,
    clients,
    credits,
    occupied,
  } = await view(id, day, admin);
  const { plans, memberships } = await monthlyView(id, uid, admin);
  const ready = !!merchant && accountReady() && (await verifyMerchant(merchant).catch(() => false));
  const boss = admin && owner,
    people = staff
      .filter((x) => x.active)
      .map(({ id, name, color, opens, closes, days, active }) => ({
        id,
        name,
        color,
        opens,
        closes,
        days,
        active,
      })),
    link = siteUrl() + pathFor(id);
  const area = boss ? settingsAreas.find((a) => a.key === sp.ajuste) : undefined;
  const showAgenda = !area;
  const brand = agendaBrand(id, settings?.branding);
  const agendaHref = pathFor(id, admin) + '?day=' + encodeURIComponent(day);

  const settingsHref = (key: (typeof settingsAreas)[number]['key']) => agendaHref + '&ajuste=' + key + '#ajustes';
  const nowLocal = local(new Date());
  const iconOf = (key: string) => settingsAreas.find((a) => a.key === key)?.icon || '';
  const calendarTabs = [
    { label: 'Calendario', href: agendaHref, icon: settingsAreas[0].icon, on: true },
    { label: 'Equipo', href: settingsHref('equipo'), icon: iconOf('equipo') },
    { label: 'Servicios', href: settingsHref('servicios'), icon: iconOf('servicios') },
    { label: 'Caja', href: settingsHref('pagos'), icon: iconOf('pagos') },
    { label: 'Clientes', href: settingsHref('clientes'), icon: iconOf('clientes') },
  ];
  const manualShortcut = boss && showAgenda && settings?.enabled && sp.accion === 'nueva-cita';

  function scope(op: string, visit = '') {
    return (
      <>
        <input type="hidden" name="shop" value={id} />
        <input type="hidden" name="op" value={op} />
        <input type="hidden" name="day" value={day} />
        <input type="hidden" name="visit" value={visit} />
        {admin && <input type="hidden" name="admin" value="1" />}
      </>
    );
  }
  function professional(p?: Staff) {
    return (
      <details key={p?.id || 'add'}>
        <summary>{p ? p.name + ' · ' + p.commission / 100 + '%' : '+ Profesional y turnos'}</summary>
        <form action={agendaAction}>
          {scope('staff')}
          <input type="hidden" name="staff" value={p?.id || ''} />
          <div className={css.grid}>
            {field('name', 'Nombre', p?.name)}
            {field('email', 'Correo del equipo', p?.email, 'email')}
            {field('commission', 'Comisión (%)', (p?.commission || 0) / 100, 'number')}
            {field('color', 'Color', p?.color || '#f52235', 'color')}
            {field('opens', 'Entrada', clock(p?.opens ?? 540), 'time')}
            {field('closes', 'Salida', clock(p?.closes ?? 1020), 'time')}
          </div>
          <p>
            El acceso a la agenda requiere el mismo correo verificado en Equipo. La comisión se calcula sobre
            el valor del servicio completado.
          </p>
          <div className={css.row}>
            {['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].map((d, i) => (
              <label key={i}>
                <input
                  type="checkbox"
                  name="days"
                  value={i}
                  defaultChecked={p ? p.days.includes(i) : i > 0 && i < 6}
                />
                {d}
              </label>
            ))}
          </div>
          {flag('active', 'Activo', p?.active ?? true)}
          <button>Guardar profesional</button>
        </form>
      </details>
    );
  }
  function service(i?: Service) {
    return (
      <details key={i?.id || 'add'}>
        <summary>
          {i ? i.name + ' · ' + money(i.price) + ' · ' + i.duration + ' min' : '+ Servicio o extra'}
        </summary>
        <form action={agendaAction}>
          {scope('service')}
          <input type="hidden" name="item" value={i?.id || ''} />
          <div className={css.grid}>
            {field('name', 'Nombre', i?.name)}
            {field('price', 'Precio final ($)', i ? i.price / 100 : '', 'number')}
            {ready || i?.deposit ? field('deposit', 'Depósito ($)', (i?.deposit || 0) / 100, 'number') : null}
            {field('duration', 'Duración en minutos', i?.duration ?? 30, 'number')}
            {field('buffer', 'Limpieza al terminar (min)', i?.buffer ?? 0, 'number')}
            {field('offset_min', 'Inicio del procesamiento (min)', i?.offset_min ?? 0, 'number')}
            {field('gap', 'Tiempo libre durante el proceso (min)', i?.gap ?? 0, 'number')}
          </div>
          <p>
            Si puedes atender a otra persona mientras el producto actúa, indica cuándo comienza ese intervalo
            y cuánto dura.
          </p>
          {field('question', 'Pregunta antes de reservar (sin datos sensibles)', i?.question, 'text', false)}
          <label>
            Consentimiento que el cliente debe aceptar
            <textarea name="consent" defaultValue={i?.consent} maxLength={800} />
          </label>
          <b>Profesionales permitidos · vacío para todos</b>
          {staff.map((p) => (
            <label key={p.id}>
              <input type="checkbox" name="assigned" value={p.id} defaultChecked={i?.staff.includes(p.id)} />
              {p.name}
            </label>
          ))}
          {flag('extra', 'Solo como complemento', i?.extra)}
          {flag('active', 'Disponible', i?.active ?? true)}
          <button>Guardar servicio</button>
        </form>
      </details>
    );
  }
  return (
    <div className={css.box + (admin ? ' zp-box' : '')} data-admin={admin || undefined} data-setting={area?.key}>
      <header data-branded={brand ? 'true' : undefined} style={brand ? {'--booking-accent': brand.color} as React.CSSProperties : undefined}>
        {brand?.cover && <img className={css.brandCover} src={brand.cover} alt="" />}
        <div className={css.brandIdentity}>
          {brand?.logo && <img className={css.brandLogo} src={brand.logo} alt="" />}
          <div><small>PICHEA · BOOKING PRO</small>
            <h1>{l.name}</h1>
            <p>{admin ? (settings?.enabled ? 'Agenda activa' : 'En configuración') : 'Reserva tu cita'}</p>
          </div>
          {brand?.avatar && <img className={css.brandAvatar} src={brand.avatar} alt="Foto de perfil" />}
        </div>
      </header>
      <p>
        <a href={admin ? '/panel/agenda' : '/negocio/' + encodeURIComponent(id)}>
          ← {admin ? 'Mis negocios' : 'Volver al negocio'}
        </a>
      </p>
      {boss && <>
        <section aria-label="Resumen de Booking Pro" className={css.ownerOverview}>
          <div className={css.overviewHead}>
            <h2>Resumen rápido</h2>
            <small>Citas del {new Intl.DateTimeFormat('es-PR', { day: 'numeric', month: 'short', timeZone: 'America/Puerto_Rico' }).format(at(day, '12:00'))}</small>
          </div>
          <dl className={css.overviewStats}>
            <div><dt>Citas del día</dt><dd>{visits.filter(v => v.state !== 'block').length}</dd></div>
            <div><dt>Confirmadas</dt><dd>{visits.filter(v => v.state === 'confirmed').length}</dd></div>
            <div><dt>Completadas</dt><dd>{visits.filter(v => v.state === 'done').length}</dd></div>
            <div><dt>Profesionales activos</dt><dd>{people.length}</dd></div>
            <div><dt>Servicios activos</dt><dd>{items.filter(i => i.active && !i.extra).length}</dd></div>
          </dl>
          <nav aria-label="Accesos rápidos" className={css.quickLinks}>
            {settings?.enabled && <a href={agendaHref + '&accion=nueva-cita#nueva-cita'}>＋ Nueva cita</a>}
            <a href={settingsHref('equipo')}>Editar turnos</a>
            <a href={settingsHref('servicios')}>Editar servicios</a>
            <a href={settingsHref('compartir')}>Enlace y QR</a>
          </nav>
        </section>
        <nav aria-label="Áreas de Booking Pro" className={css.settingsNav}>
          <div className={css.navHead}>
            <h2>Configuración</h2>
            <a href={agendaHref} className={css.dayLink} aria-current={showAgenda ? 'page' : undefined}>Agenda del día</a>
          </div>
          <div className={css.settingsGrid}>
            {settingsAreas.map(item => <a key={item.key} data-color={item.color} href={settingsHref(item.key)} aria-current={area?.key === item.key ? 'page' : undefined}>
              <span className={css.settingIcon} aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={item.icon} /></svg></span>
              <span><strong>{item.name}</strong><small>{item.detail}</small></span>
            </a>)}
          </div>
        </nav>
      </>}
      <div id="ajustes" className={css.sectionStart}>
        {area && <h2>{area.name}</h2>}
        {sp.error && <aside role="alert">{String(sp.error).slice(0, 200)}</aside>}
        {sp.ok && <aside role="status">Cambio guardado.</aside>}
      </div>
      {area?.key === 'marca' && (
        <section className={css.settingsPanel} aria-label="Marca de la página de reservas">
          <p>Personaliza la página de citas de este negocio. No cambia la ficha del directorio ni la tarjeta de Connect.</p>
          <form action={agendaAction}>
            {scope('branding')}
            <div className={css.brandColor}>{field('brandColor','Color de la marca',brand?.color ?? '#2455b6','color')}</div>
            <div className={css.brandGrid}>
              {([
                ['logo', 'Logo', brand?.logo],
                ['avatar', 'Foto de perfil', brand?.avatar],
                ['cover', 'Foto de portada', brand?.cover],
              ] as const).map(([key, label, current]) => (
                <div key={key} className={css.brandField}>
                  <label>{label}<input type="file" name={key} accept="image/png,image/jpeg" /></label>
                  {current && <label><input type="checkbox" name={'remove_' + key} /> Quitar {label.toLowerCase()}</label>}
                </div>
              ))}
            </div>
            <p>JPG o PNG, hasta 1 MB por imagen. Si no subes una nueva, se conserva la anterior.</p>
            <button>Guardar marca</button>
          </form>
        </section>
      )}
      {area?.key === 'pagos' && (
        <details open>
          <summary>Método de cobro · {ready ? 'Stripe conectado' : 'Cobro en caja'}</summary>
          <p>
            Registra efectivo, ATH Móvil o terminal después de cobrar. Con Stripe Connect puedes recibir
            depósitos y pagos con tarjeta.
          </p>
          {!ready && accountReady() && (
            <form action={agendaAction}>
              {scope('connectStripe')}
              {merchant && <p>Falta validar la cuenta o los eventos de pago de Stripe.</p>}
              <label>
                <input type="checkbox" required name="acceptConnect" />
                Autorizo vincular mi cuenta de cobros para mis negocios en Pichea mediante Stripe Express.
              </label>
              <button>{merchant ? 'Continuar en Stripe' : 'Configurar Stripe Connect'}</button>
            </form>
          )}
        </details>
      )}
      {monthly() && (ready || memberships.length > 0) && settings?.enabled && (!admin || area?.key === 'clientes') && (
        <details open={!!memberships.length}>
          <summary>Membresías mensuales</summary>
          {boss && (
            <form action={agendaAction}>
              {scope('newplan')}
              <label>
                Servicio sin depósito
                <select name="service" required>
                  {items
                    .filter((i) => i.active && !i.extra && !i.deposit)
                    .map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name}
                      </option>
                    ))}
                </select>
              </label>
              {field('amount', 'Precio mensual ($)', '', 'number')}
              {field('units', 'Sesiones por mes', 1, 'number')}
              <button>Crear plan mensual</button>
            </form>
          )}
          {plans
            .filter((p) => !memberships.some((m) => m.plan === p.id))
            .map((p) => (
              <form action={agendaAction} key={p.id}>
                {scope(boss ? 'archiveplan' : 'joinplan')}
                <input type="hidden" name="plan" value={p.id} />
                <b>
                  {p.name} · {p.units} sesiones · {money(p.amount)} al mes
                </b>
                {!boss && (
                  <label>
                    <input type="checkbox" required name="recurring" />
                    Acepto la renovación mensual hasta cancelar. Las sesiones sin usar vencen al finalizar
                    cada periodo.
                  </label>
                )}
                <button>{boss ? 'Cerrar a nuevas altas' : 'Suscribirme en Stripe'}</button>
              </form>
            ))}
          {memberships.map((m) => (
            <article key={m.id}>
              <h3>
                {m.name} · {money(m.amount)} al mes
              </h3>
              <p>
                {m.remaining ?? 0} sesiones disponibles{' '}
                {m.ends ? 'hasta ' + local(m.ends).replace('T', ' ') : ''}
              </p>
              {m.state === 'ending' ? (
                <p>Renovación cancelada.</p>
              ) : (
                <form action={agendaAction}>
                  {scope('leaveplan')}
                  <input type="hidden" name="member" value={m.id} />
                  <label>
                    <input type="checkbox" name="cancelPlan" required />
                    Confirmo la cancelación de la renovación o del alta pendiente.
                  </label>
                  <button>Cancelar renovación</button>
                </form>
              )}
            </article>
          ))}
        </details>
      )}
      {area?.key === 'equipo' && <section aria-label="Profesionales y turnos">
        <p>Define quién atiende las citas y en qué horarios.</p>
        {professional()}{staff.map((p) => professional(p))}
      </section>}
      {area?.key === 'servicios' && <section aria-label="Servicios y precios">
        <p>Organiza los servicios que ofreces, su precio y duración.</p>
        {service()}{items.map((i) => service(i))}
      </section>}
      {area?.key === 'reservas' && (
        <section className={css.settingsPanel} aria-label="Activación y política de reservas">
          <form action={agendaAction}>
            {scope('configure')}
            <div className={css.grid}>
              {field('lead', 'Anticipación mínima (minutos)', settings?.lead ?? 60, 'number')}
              {field('cutoff', 'Límite de cancelación (horas antes)', settings?.cutoff ?? 24, 'number')}
            </div>
            <label>
              Política de cancelaciones y ausencias
              <textarea name="policy" maxLength={1000} defaultValue={settings?.policy} />
            </label>
            {flag(
              'retain',
              'Retener únicamente el depósito si el cliente acepta la política y el equipo registra su ausencia',
              settings?.retain,
            )}
            <p>
              Al activar Booking Pro, las citas por hora sustituyen la agenda anterior de esta ficha. Atiende
              primero todas las reservas pendientes.
            </p>
            {!l.bookable && flag('enablePublic', 'Permitir reservas públicas en esta ficha')}
            {flag('enabled', 'Usar Booking Pro para las citas de esta ficha', settings?.enabled)}
            <button>Guardar configuración</button>
          </form>
        </section>
      )}
      {showAgenda && <>
      {admin && !boss && (
        <div className={css.stats}>
          <article>
            <small>Citas</small>
            <strong>{visits.filter((v) => v.state !== 'block').length}</strong>
          </article>
          <article>
            <small>Confirmadas</small>
            <strong>{visits.filter((v) => v.state === 'confirmed').length}</strong>
          </article>
          <article>
            <small>Completadas</small>
            <strong>{visits.filter((v) => v.state === 'done').length}</strong>
          </article>
        </div>
      )}
      {!admin && (
        <form method="get" className={css.row} action={pathFor(id, admin)}>
          {sp.ref && <input type="hidden" name="ref" value={sp.ref} />}
          <label>
            Fecha · Puerto Rico
            <input type="date" name="day" defaultValue={day} required />
          </label>
          <button>Ver día</button>
        </form>
      )}
      {admin && (
        <AgendaCalendar
          shop={id}
          day={day}
          today={nowLocal.slice(0, 10)}
          nowMin={minutes(nowLocal.slice(11, 16))}
          basePath={pathFor(id, admin)}
          people={people.map(({ id, name, color, opens, closes, days }) => ({ id, name, color, opens, closes, days }))}
          visits={visits.map((v) => {
            const s = local(v.start_at),
              f = local(v.finish);
            const start = minutes(s.slice(11, 16));
            const end = f.slice(0, 10) > s.slice(0, 10) ? 1440 : Math.max(start + 15, minutes(f.slice(11, 16)));
            return {
              id: v.id,
              staff: v.staff,
              client: v.name,
              service: v.state === 'block' ? '' : (v.detail?.items || []).map((i: Service) => i.name).join(' + '),
              start,
              end,
              state: v.state,
              amount: v.amount,
              paid: v.paid,
            };
          })}
          newHref={settings?.enabled ? agendaHref + '&accion=nueva-cita#nueva-cita' : undefined}
          tabs={boss ? calendarTabs : undefined}
        />
      )}
      {settings?.enabled && (
        <details id="nueva-cita" open={!admin || !!manualShortcut}>
          <summary>{admin ? '+ Cita manual' : 'Horarios y servicios'}</summary>
          <BookingForm
            key={day + settings.revision}
            now={Date.now()}
            shop={id}
            admin={admin}
            day={day}
            people={people}
            items={items.filter((i) => i.active)}
            busy={occupied.map((b) => ({ staff: b.staff, a: +b.a, b: +b.b }))}
            policy={
              settings.policy +
              (settings.retain ? ' Si no te presentas, el negocio retiene el depósito.' : '')
            }
            lead={settings.lead}
            cutoff={settings.cutoff}
            revision={settings.revision}
            referral={sp.ref || ''}
          />
        </details>
      )}
      {admin && !!people.length && (
        <details>
          <summary>Bloquear tiempo libre</summary>
          <form action={agendaAction}>
            {scope('block')}
            <select aria-label="Profesional" name="staff">
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            {field('time', 'Hora', '', 'time')}
            {field('length', 'Minutos', 30, 'number')}
            {field('repeat', 'Repeticiones', 1, 'number')}
            {field('weeks', 'Intervalo en semanas', 1, 'number')}
            <button>Bloquear</button>
          </form>
        </details>
      )}
      <h2>{admin ? 'Atención y caja' : 'Mis próximas citas'}</h2>
      {!visits.length && <p>Sin citas para mostrar.</p>}
      {visits.map((v) => (
        <article key={v.id} id={'cita-' + v.id}>
          <small>
            {states[v.state]} · {local(v.start_at).replace('T', ' ')} ·{' '}
            {staff.find((p) => p.id === v.staff)?.name}
          </small>
          <h3>{v.name}</h3>
          {v.state !== 'block' && (
            <>
              <p>{v.detail.items.map((i: Service) => i.name).join(' + ')}</p>
              <b>
                {money(v.amount)} · Balance {money(v.amount - v.paid)}
              </b>
            </>
          )}
          {admin && v.state !== 'block' && (
            <details>
              <summary>Contacto y formulario</summary>
              <p>
                {v.email} {v.phone}
              </p>
              {v.detail.items.map((i: Service, n: number) => (
                <p key={i.id}>
                  {i.question} {v.detail.answers[n]} {i.consent}
                </p>
              ))}
              <small>Registro · {v.detail.accepted}</small>
            </details>
          )}
          {!admin &&
            v.state === 'confirmed' &&
            !v.paid &&
            v.detail.items.length === 1 &&
            memberships
              .filter((m) => m.remaining > 0 && m.service === v.detail.items[0].id)
              .map((m) => (
                <form key={m.id} action={agendaAction}>
                  {scope('redeem', v.id)}
                  <input type="hidden" name="member" value={m.id} />
                  <button>Usar una sesión de mi membresía</button>
                </form>
              ))}
          {v.state === 'confirmed' && v.amount > v.paid && (
            <>
              {ready && (
                <form action={agendaAction}>
                  {scope('card', v.id)}
                  <button>Cobrar balance con Stripe</button>
                </form>
              )}
              {admin && (
                <details>
                  <summary>Registrar cobro en caja</summary>
                  <form action={agendaAction}>
                    {scope('pay', v.id)}
                    <input type="hidden" name="prior" value={v.paid} />
                    <label>
                      Método
                      <select name="method">
                        <option>Efectivo</option>
                        <option>ATH Móvil</option>
                        <option>Terminal externo</option>
                        <option>Crédito</option>
                      </select>
                    </label>
                    {field('amount', 'Importe recibido', (v.amount - v.paid) / 100, 'number')}
                    {field('code', 'Código de regalo, paquete o membresía', undefined, 'text', false)}
                    <label>
                      <input type="checkbox" name="collected" required />
                      Confirmo el pago externo o el canje de crédito.
                    </label>
                    <button>Registrar pago</button>
                  </form>
                </details>
              )}
            </>
          )}
          <div className={css.row}>
            {admin && v.state === 'confirmed' && (
              <>
                <form action={agendaAction}>
                  {scope('done', v.id)}
                  <button>Completar</button>
                </form>
                <form action={agendaAction}>
                  {scope('absent', v.id)}
                  {v.paid > 0 && (
                    <label>
                      <input type="checkbox" name="ack" required />
                      Confirmo la ausencia y la retención autorizada del depósito de {money(v.paid)}.
                    </label>
                  )}
                  <button className={css.light}>Ausente</button>
                </form>
              </>
            )}
            {boss && v.state === 'confirmed' && !v.member_invoice && v.paid > 0 && (
              <details>
                <summary>Reembolso por Stripe</summary>
                <form action={agendaAction}>
                  {scope('refund', v.id)}
                  <label>
                    <input type="checkbox" name="approve" required />
                    Cancelar la cita y devolver {money(v.paid)} al cliente.
                  </label>
                  <button>Confirmar devolución</button>
                </form>
              </details>
            )}
            {!admin && v.state === 'confirmed' && (
              <details>
                <summary>Cambiar horario</summary>
                <form action={agendaAction}>
                  {scope('move', v.id)}
                  <input type="hidden" name="staff" value={v.staff} />
                  {field('newDay', 'Fecha', local(v.start_at).slice(0, 10), 'date')}
                  {field('time', 'Hora de Puerto Rico', local(v.start_at).slice(11), 'time')}
                  <button>Confirmar nuevo horario</button>
                </form>
              </details>
            )}
            {['confirmed', 'block'].includes(v.state) && (!v.paid || v.member_invoice) && (
              <details>
                <summary>Cancelar</summary>
                <form action={agendaAction}>
                  {scope('cancel', v.id)}
                  <button>Confirmar cancelación</button>
                </form>
              </details>
            )}
          </div>
        </article>
      ))}
      {!admin && (
        <form action={agendaAction}>
          {scope('unsubscribe')}
          <button className={css.light}>Desactivar promociones</button>
        </form>
      )}
      </>}
      {area?.key === 'pagos' && (
          <details open>
            <summary>Cierre diario y comisiones</summary>
            <form method="get" className={css.row} action={pathFor(id, admin)}>
              <input type="hidden" name="ajuste" value="pagos" />
              <label>Fecha · Puerto Rico<input type="date" name="day" defaultValue={day} required /></label>
              <button>Ver cierre</button>
            </form>
            <p>Movimientos por fecha de cobro. Los créditos canjeados no generan otra entrada de dinero.</p>
            {receipts.map((r) => (
              <p key={r.method}>
                {r.method} · {money(r.total)}
              </p>
            ))}
            <h3>Por fecha de cita</h3>
            {stats.map((r, n) => (
              <article key={n}>
                <b>{r.name}</b>
                <p>
                  {r.done} completadas · {r.absent} ausencias
                </p>
                <p>
                  Pagos y canjes {money(r.paid)} · Comisión {money(r.earnings)} · Boost {money(r.fees)}
                </p>
              </article>
            ))}
          </details>
      )}
      {area?.key === 'clientes' && <>
          <details>
            <summary>Regalos y paquetes</summary>
            <form action={agendaAction}>
              {scope('credit')}
              <label>
                Producto
                <select name="kind">
                  <option value="gift">Tarjeta de regalo</option>
                  <option value="package">Paquete de sesiones</option>
                  <option value="membership">Membresía por periodo</option>
                </select>
              </label>
              {field('price', 'Total cobrado en caja ($)', '', 'number')}
              {field('expires', 'Vencimiento', '', 'date')}
              {field('email', 'Correo para paquetes y membresías', '', 'email', false)}
              <label>
                Servicio para sesiones
                <select name="item">
                  {items
                    .filter((i) => !i.extra)
                    .map((i) => (
                      <option value={i.id} key={i.id}>
                        {i.name}
                      </option>
                    ))}
                </select>
              </label>
              {field('count', 'Sesiones incluidas', 1, 'number')}
              <label>
                <input type="checkbox" name="collected" required />
                Ya recibí el dinero.
              </label>
              <button>Emitir código</button>
            </form>
            {credits.map((c) => (
              <article key={c.code}>
                <b>{c.code}</b>
                <p>
                  {c.email} · {c.kind === 'gift' ? money(c.remaining) : c.remaining + ' sesiones'} ·{' '}
                  {local(c.expires).slice(0, 10)}
                </p>
              </article>
            ))}
          </details>
          <details>
            <summary>Clientes e importación</summary>
            <form action={agendaAction}>
              {scope('import')}
              <label>
                CSV de hasta 500 clientes · nombre,email,telefono
                <input type="file" accept=".csv" name="csv" required />
              </label>
              <button>Importar contactos</button>
            </form>
            <datalist id="bpclients">
              {clients.map((c) => (
                <option key={c.email} value={c.email}>
                  {c.name}
                </option>
              ))}
            </datalist>
            {clients.map((c) => (
              <p key={c.email}>
                {c.name} · {c.email} · {c.phone}
              </p>
            ))}
          </details>
      </>}
      {area?.key === 'compartir' && (!settings?.enabled ? (
        <p>Activa Booking Pro desde <a href={agendaHref+'&ajuste=reservas#ajustes'}>Reservas</a> para habilitar los enlaces y el QR.</p>
      ) : (
            <details open>
              <summary>Enlace, código QR e integraciones</summary>
              {process.env.AGENDA_GOOGLE_LOCATIONS && (
                <form action={agendaAction}>
                  {scope('google')}
                  <label>
                    <input name="approve" type="checkbox" required />
                    Publicar el enlace de citas en mi ficha autorizada de Google
                  </label>
                  <button>Conectar Google Business Profile</button>
                </form>
              )}
              <p>Enlace para tu perfil de Google, Instagram o Facebook</p>
              <a href={link}>{link}</a>
              <img alt="QR de reservas" width="170" height="170" src={await QRCode.toDataURL(link)} />
              <label>
                Botón para insertar en tu web
                <textarea
                  readOnly
                  value={'<a target="_blank" rel="noopener" href="' + link + '">Reservar ahora</a>'}
                />
              </label>
            </details>
      ))}
    </div>
  );
}
