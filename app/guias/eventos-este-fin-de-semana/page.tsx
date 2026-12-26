import type { Metadata } from 'next';
import Link from 'next/link';
import { events as editorialEvents } from '@/app/cartelera/events';
import { sourceAction } from '@/app/cartelera/editorial-list';
import { db, featureOn } from '@/lib/auth';
import { guidePaths, weekendLabel } from '@/lib/editorial-guides';
import { homeWeekend, weekendEventRows, type HomeWeekendEvent } from '@/lib/home-weekend';
import { siteUrl } from '@/lib/stripe';
import styles from '../guide.module.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Eventos este fin de semana en Puerto Rico — Pichea',
  description: 'Agenda de viernes a domingo en Puerto Rico, con fechas, lugares y enlaces oficiales a los organizadores y boleterías.',
  alternates: { canonical: `${siteUrl()}${guidePaths.weekend}` },
};

const officialEvents = new Map(editorialEvents.map(event => [event.slug, event]));
const time = new Intl.DateTimeFormat('es-PR', { timeZone: 'America/Puerto_Rico', dateStyle: 'medium', timeStyle: 'short' });

export default async function WeekendGuide() {
  const now = new Date();
  const window = homeWeekend(now);
  const enabled = await featureOn('feature_events');
  const client = enabled ? db() : null;
  let native: HomeWeekendEvent[] = [];
  if (client) {
    const { data } = await client.from('events').select('id,title,starts_at,venue,town')
      .eq('status', 'approved').gte('starts_at', window.start).lt('starts_at', window.end)
      .order('starts_at', { ascending: true }).limit(48);
    native = data ?? [];
  }
  const rows = weekendEventRows(native, editorialEvents, now).slice(0, 36);
  return (
    <article className={styles.guide}>
      <nav aria-label="Ruta" className={styles.crumbs}><Link href="/eventos">Eventos</Link><span aria-current="page">Este fin de semana</span></nav>
      <header className={styles.hero}>
        <p className={styles.kicker}>{weekendLabel(window.friday, window.end)}</p>
        <h1>Eventos este fin de semana en Puerto Rico</h1>
        <p>Haz el plan por pueblo y por hora. Aquí juntamos actividades de la cartelera de Pichea con eventos que publican sus propios organizadores.</p>
      </header>
      <section className={styles.section} aria-labelledby="agenda">
        <h2 id="agenda">Agenda de viernes a domingo</h2>
        <p>Las horas son de Puerto Rico. En eventos de varios días, confirma la función del día y la disponibilidad en la página oficial antes de salir.</p>
        {rows.length ? <ul className={styles.grid}>
          {rows.map(row => {
            if (row.kind === 'editorial') {
              const e = officialEvents.get(row.event.slug);
              if (!e) return null;
              const source = sourceAction(e);
              return <li key={`e-${e.slug}`} className={styles.item}>
                <small>{e.category} · {e.date}{e.time ? ` · ${e.time}` : ''}</small>
                <h3><Link href={`/cartelera/${encodeURIComponent(e.slug)}`}>{e.title}</Link></h3>
                <p>{e.town} · {e.venue}</p><p>{e.summary}</p>
                <a className={styles.action} href={source.href} aria-label={source.label + ": " + e.title}>{source.label}</a>
              </li>;
            }
            const e = row.event;
            return <li key={`n-${e.id}`} className={styles.item}>
              <time dateTime={e.starts_at}>{time.format(new Date(e.starts_at))}</time>
              <h3>{e.title}</h3><p>{[e.town, e.venue].filter(Boolean).join(' · ')}</p>
              <Link className={styles.action} href={`/eventos/${encodeURIComponent(e.id)}`} aria-label={"Ver evento: " + e.title}>Ver evento</Link>
            </li>;
          })}
        </ul> : <p>Todavía no hay eventos confirmados para estas fechas. No significa que no haya actividades: puedes consultar la cartelera completa.</p>}
      </section>
      <section className={styles.section} aria-labelledby="completa"><h2 id="completa">Completa el plan</h2>
        <div className={styles.tags}><Link className={styles.action} href="/eventos">Ver toda la cartelera</Link><Link className={styles.action} href="/mapa">Abrir el mapa</Link><Link className={styles.action} href={guidePaths.restaurants}>Dónde comer en San Juan</Link></div>
      </section>
    </article>
  );
}
