import Link from 'next/link';
import Icon, { type IconName } from '@/components/Icon';
import { T } from '@/components/I18n';
import { puertoRicoMidnight } from '@/lib/admin-pulse';
import type { db } from '@/lib/auth';
import type { adminReviewQueue } from './review-queue';
import s from './admin-overview.module.css';

type CountResult = { count: number | null; error: unknown };
const resultCount = (result: CountResult) => result.error ? null : result.count;
const number = new Intl.NumberFormat('es-PR');
const moment = new Intl.DateTimeFormat('es-PR', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Puerto_Rico' });
const countLabel = (value: number | null | undefined) => value == null ? '—' : number.format(value);

export async function readOverviewMetrics(c: NonNullable<ReturnType<typeof db>>, now = new Date()) {
  const end = now.toISOString();
  const weekStart = new Date(now.getTime() - 7 * 86_400_000).toISOString();
  const published = () => c.from('listings').select('id', { count: 'exact', head: true }).eq('status', 'approved');
  const [listings, covers, visits, reservations] = await Promise.all([
    published(),
    published().or('photo_url.is.null,photo_url.eq.""'),
    c.from('pichea_events').select('id', { count: 'exact', head: true })
      .eq('kind', 'visit').gte('created_at', puertoRicoMidnight(now)).lte('created_at', end),
    c.from('bookings').select('id', { count: 'exact', head: true })
      .eq('status', 'confirmed').gte('created_at', weekStart).lte('created_at', end),
  ]);
  return { listings: resultCount(listings), covers: resultCount(covers), visits: resultCount(visits), reservations: resultCount(reservations), checkedAt: now };
}

const shortcuts = [
  { href: '/admin/buscador', icon: 'search', tone: 'blue', es: 'Buscar negocios', en: 'Find businesses', note: 'Por pueblo y categoría', hint: 'By town and category' },
  { href: '/admin/importer', icon: 'plus', tone: 'violet', es: 'Importador', en: 'Importer', note: 'Busca y revisa antes de publicar', hint: 'Find and review before publishing' },
  { href: '/admin/revisar-fichas', icon: 'check', tone: 'blue', es: 'Revisar fichas', en: 'Review listings', note: 'Portadas e información', hint: 'Cover photos and details' },
  { href: '/admin/estadisticas', icon: 'route', tone: 'violet', es: 'Estadísticas', en: 'Statistics', note: 'Tráfico y actividad', hint: 'Traffic and activity' },
] as const satisfies readonly { href: string; icon: IconName; tone: 'blue' | 'violet'; es: string; en: string; note: string; hint: string }[];

export default function AdminOverview({ metrics, entries, queueComplete }: {
  metrics: Awaited<ReturnType<typeof readOverviewMetrics>> | null;
  entries: ReturnType<typeof adminReviewQueue>;
  queueComplete: boolean;
}) {
  const cards = [
    { icon: 'grid', tone: 'blue', es: 'Fichas publicadas', en: 'Published listings', note: 'En el directorio de Pichea', hint: 'In the Pichea directory', value: metrics?.listings, href: '/admin?tab=negocios&status=approved' },
    { icon: 'filter', tone: 'violet', es: 'Sin portada', en: 'Missing covers', note: 'Publicadas sin portada guardada', hint: 'Published without a saved cover', value: metrics?.covers, href: '/admin/revisar-fichas?vista=missing' },
    { icon: 'route', tone: 'blue', es: 'Visitas hoy', en: 'Visits today', note: 'Sesiones registradas · hora PR', hint: 'Tracked sessions · PR time', value: metrics?.visits, href: '/admin/estadisticas' },
    { icon: 'check', tone: 'violet', es: 'Reservas confirmadas', en: 'Confirmed bookings', note: 'Creadas en los últimos 7 días', hint: 'Created in the last 7 days', value: metrics?.reservations, href: '/admin/estadisticas/resultados' },
  ] as const;
  return (
    <div className={`section ${s.overview}`}>
      <section className={s.snapshot} aria-labelledby="overview-heading">
        <header className={s.heading}>
          <div>
            <span className={s.eyebrow}><T es="PICHEA · OPERACIONES" en="PICHEA · OPERATIONS" /></span>
            <h2 id="overview-heading"><T es="Resumen operativo" en="Operations overview" /></h2>
            <p><T es="Lo que está pasando y lo que necesita tu atención." en="What’s happening and what needs your attention." /></p>
          </div>
          <a className={s.report} href="/admin/estadisticas"><T es="Ver estadísticas" en="View statistics" /><Icon name="chevron" size={16} /></a>
        </header>
        <dl className={s.metrics}>
          {cards.map(card => (
            <div className={s.metric} key={card.es}>
              <dt><span className={s[card.tone]}><Icon name={card.icon} size={18} /></span><Link href={card.href} prefetch={false}><T es={card.es} en={card.en} /></Link></dt>
              <dd>{countLabel(card.value)}</dd>
              <dd className={s.context}><T es={card.note} en={card.hint} /></dd>
            </div>
          ))}
        </dl>
        <p className={s.asOf}>
          {metrics && <><T es="Consulta" en="Checked" /> <time dateTime={metrics.checkedAt.toISOString()}>{moment.format(metrics.checkedAt)}</time> · PR</>}
          {cards.some(card => card.value == null) && <> · <T es="— indica que el dato no está disponible" en="— means the metric is unavailable" /></>}
        </p>
      </section>
      <div className={s.workspace}>
        <section className={s.panel} aria-labelledby="queue-heading">
          <header className={s.panelHead}><h2 id="queue-heading"><T es="Por atender" en="Needs attention" /></h2><Link href="/admin/estadisticas/operaciones" prefetch={false}><T es="Ver operaciones" en="View operations" /><Icon name="chevron" size={14} /></Link></header>
          {!queueComplete && <p className={s.notice}><T es="No se pudieron consultar todas las colas." en="Some queues could not be checked." /></p>}
          {entries.length > 0 ? (
            <ul className={s.queue}>
              {entries.map(({ key, es, en, href, count }) => (
                <li key={key}><Link href={href} prefetch={false}><span className={key === 'reports' ? s.urgent : s.pill}>{number.format(count)}</span><span><T es={es} en={en} /></span><Icon name="chevron" size={15} /></Link></li>
              ))}
            </ul>
          ) : queueComplete && <p className={s.empty}><Icon name="check" size={18} /><T es="No hay pendientes en estas colas." en="Nothing pending in these queues." /></p>}
        </section>
        <section className={s.panel} aria-labelledby="shortcuts-heading">
          <header className={s.panelHead}><h2 id="shortcuts-heading"><T es="Accesos rápidos" en="Quick actions" /></h2><Link href="/admin/estadisticas/directorio" prefetch={false}><T es="Salud del directorio" en="Directory health" /><Icon name="chevron" size={14} /></Link></header>
          <ul className={s.shortcuts}>
            {shortcuts.map(({ href, icon, tone, es, en, note, hint }) => (
              <li key={href}><a href={href}><span className={s[tone]}><Icon name={icon} size={20} /></span><strong><T es={es} en={en} /></strong><small><T es={note} en={hint} /></small></a></li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
