import TopBar from '@/components/TopBar';
import { Notice } from '@/components/Dash';
import { requireSession } from '@/lib/auth';
import { TASK_CATS } from '@/lib/market';
import { createTask } from '@/app/actions/more';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Pedir un servicio — Pichea' };

export default async function NuevaTarea({ searchParams }: { searchParams: Promise<{ error?: string; category?: string; town?: string }> }) {
  const { error, category, town } = await searchParams;
  const requestedCategory = TASK_CATS.some(c => c.slug === category) ? category : undefined;
  const requestedTown = town?.slice(0, 80);
  const next = new URLSearchParams();
  if (requestedCategory) next.set('category', requestedCategory);
  if (requestedTown) next.set('town', requestedTown);
  await requireSession(next.size ? `/tareas/nueva?${next}` : '/tareas/nueva');
  return (
    <>
      <TopBar title="Pedir un servicio" back="/tareas" />
      {error && <Notice kind="err">Escribe qué necesitas.</Notice>}
      <section className="section" style={{ paddingBottom: 28 }}>
        <form action={createTask} className="form">
          <div className="field">
            <label htmlFor="title">¿Qué necesitas?</label>
            <input id="title" name="title" required maxLength={120} placeholder="Ej: Limpiar casa de 3 cuartos, instalar abanico" />
          </div>
          <div className="field">
            <label htmlFor="category">Tipo de servicio</label>
            <select id="category" name="category" defaultValue={requestedCategory ?? 'handyman'}>
              {TASK_CATS.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="row gap-8">
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="town">Pueblo</label>
              <input id="town" name="town" defaultValue={requestedTown || ''} maxLength={80} placeholder="Carolina" />
            </div>
            <div className="field" style={{ width: 140 }}>
              <label htmlFor="budget">Presupuesto ($)</label>
              <input id="budget" name="budget" inputMode="decimal" placeholder="Opcional" />
            </div>
          </div>
          <div className="field">
            <label htmlFor="when_date">¿Para cuándo?</label>
            <input id="when_date" name="when_date" type="date" />
          </div>
          <div className="field">
            <label htmlFor="description">Detalles</label>
            <textarea id="description" name="description" rows={5} maxLength={3000} placeholder="Explica el trabajo, medidas, materiales, horario…" />
          </div>
          <button className="cta" type="submit" style={{ height: 52, fontSize: 16 }}>
            Publicar y recibir cotizaciones
          </button>
        </form>
      </section>
    </>
  );
}
