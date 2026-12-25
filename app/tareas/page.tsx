import { NextStep } from '@/components/NextStep';
import Link from 'next/link';
import Icon from '@/components/Icon';
import { Chip, Empty, Sec } from '@/components/Dash';
import Off from '@/components/Off';
import { featureOn, db, fdate, money } from '@/lib/auth';
import { TASK_CATS, tcat } from '@/lib/market';
import { AREA_METRO_TOWNS, SERVICE_PRO_PILOT } from '@/lib/service-pro-quotes';
import styles from './[id]/quote-comparison.module.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Servicios y tareas — Pichea', description: 'Publica lo que necesitas y recibe cotizaciones de profesionales en Puerto Rico.' };

type T = { id: string; title: string; category: string; town: string; budget: number | null; status: string; when_date: string | null; created_at: string };

export default async function Tareas({ searchParams }: { searchParams: Promise<{ cat?: string }> }) {
  if (!(await featureOn('feature_tasks'))) return <Off name="Servicios" />;
  const { cat } = await searchParams;
  const c = db();
  let items: T[] = [];
  const counts: Record<string, number> = {};
  if (c) {
    let q = c.from('tasks').select('id,title,category,town,budget,status,when_date,created_at').eq('status', 'open');
    if (cat) q = q.eq('category', cat);
    const { data } = await q.order('created_at', { ascending: false }).limit(100);
    items = (data as T[]) || [];
    if (items.length) {
      const { data: qs } = await c.from('quotes').select('task_id').in('task_id', items.map((i) => i.id));
      for (const r of (qs as { task_id: string }[]) || []) counts[r.task_id] = (counts[r.task_id] || 0) + 1;
    }
  }
  return (
    <>
      <header className="hero">
        <div className="row between">
          <h1 style={{ fontSize: 24 }}>Servicios</h1>
          <Link href="/tareas/nueva" className="icon-btn" aria-label="Pedir un servicio">
            <Icon name="plus" size={20} stroke={2.4} />
          </Link>
        </div>
        <p style={{ margin: 0, color: '#c9d4e3', fontSize: 14 }}>Pide lo que necesites y recibe cotizaciones de profesionales de la isla.</p>
        <Link href="/tareas/nueva" className="cta" style={{ height: 50, fontSize: 15 }}>
          ¿Qué necesitas? Pide cotizaciones gratis
        </Link>
      </header>
      <Sec>
        <section className={styles.pilot} aria-labelledby="service-pro-metro">
          <h2 id="service-pro-metro">Servicios Pro · Área Metro</h2>
          <p>¿Necesitas plomería, aire acondicionado o lavado a presión? Empieza tu solicitud con el servicio y el pueblo. La disponibilidad se confirma en cada cotización.</p>
          <form action="/tareas/nueva" method="get" className={styles.pilotForm}>
            <div className="field">
              <label htmlFor="pilot-service">Servicio</label>
              <select id="pilot-service" name="category" required>
                {SERVICE_PRO_PILOT.map((service) => <option key={service.slug} value={service.slug}>{service.label}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="pilot-town">Pueblo</label>
              <select id="pilot-town" name="town" required defaultValue="">
                <option value="" disabled>Escoge tu pueblo</option>
                {AREA_METRO_TOWNS.map((town) => <option key={town}>{town}</option>)}
              </select>
            </div>
            <button type="submit" className={`cta ${styles.pilotSubmit}`}>Empezar solicitud</button>
          </form>
        </section>
      </Sec>
      <Sec>
        <div className="tabs">
          <Link href="/tareas" className={`pill-btn${!cat ? ' on' : ''}`} style={{ display: 'flex', alignItems: 'center' }}>
            Todas
          </Link>
          {TASK_CATS.map((k) => (
            <Link key={k.slug} href={`/tareas?cat=${k.slug}`} className={`pill-btn${cat === k.slug ? ' on' : ''}`} style={{ display: 'flex', alignItems: 'center' }}>
              {k.label}
            </Link>
          ))}
        </div>
      </Sec>
      <Sec><NextStep title="Compara cotizaciones" hint="Pide el desglose de materiales, mano de obra y fecha disponible." actions={[["Mis solicitudes","/perfil?tab=tareas"]]} steps={['Describe el trabajo y el pueblo. Evita publicar tu dirección exacta.','Revisa las propuestas y aclara qué incluye cada precio.','Acuerda la fecha y el total con el profesional.']} /></Sec>
      <Sec title="Trabajos abiertos" right={<span className="sub">¿Eres profesional? Cotiza</span>} last>
        {items.length === 0 ? (
          <Empty cta={{ href: '/tareas/nueva', label: 'Pedir un servicio' }}>No hay trabajos abiertos en esta categoría.</Empty>
        ) : (
          <div className="list">
            {items.map((t) => (
              <Link key={t.id} href={`/tareas/${t.id}`} className="drow">
                <div className="top">
                  <span className="t">{t.title}</span>
                  <Chip status={t.status} />
                </div>
                <span className="m">
                  {tcat(t.category)} · {t.town || 'Puerto Rico'}
                  {t.when_date ? ` · para ${fdate(t.when_date)}` : ''}
                </span>
                <span className="m" style={{ fontWeight: 700, color: '#2b2b2b' }}>
                  {t.budget ? `Presupuesto ${money(t.budget)}` : 'Presupuesto abierto'} · {counts[t.id] || 0} cotizaciones
                </span>
              </Link>
            ))}
          </div>
        )}
      </Sec>
    </>
  );
}
