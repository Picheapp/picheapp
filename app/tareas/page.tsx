import Link from 'next/link';
import Icon from '@/components/Icon';
import { Chip, Empty, Sec } from '@/components/Dash';
import Off from '@/components/Off';
import { featureOn, db, fdate, money } from '@/lib/auth';
import { TASK_CATS, tcat } from '@/lib/market';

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
                <span className="m" style={{ fontWeight: 700, color: '#102D4B' }}>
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
