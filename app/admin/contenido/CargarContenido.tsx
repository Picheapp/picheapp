'use client';
import { useEffect, useState } from 'react';

type Plan = { total: number; nuevos: number; completar: number; repetidos: number; cargadas: number };

export default function CargarContenido() {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [msg, setMsg] = useState('Calculando…');
  const [busy, setBusy] = useState(false);
  const load = () => fetch('/api/admin/contenido', { cache: 'no-store' }).then(async (r) => {
    const j = await r.json();
    if (!r.ok) throw new Error(j.error);
    setPlan(j); setMsg(j.cargadas > 50 ? 'Este lote ya se cargó.' : '');
  }).catch((e) => setMsg(e.message || 'No se pudo consultar.'));
  useEffect(() => { void load(); }, []);
  const go = async () => {
    setBusy(true); setMsg('Cargando…');
    try {
      const r = await fetch('/api/admin/contenido', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ confirmar: true }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      await load();
      setMsg(`Listo: ${j.guardados} fichas nuevas y ${j.completadas} completadas.`);
    } catch (e) { setMsg((e as Error).message || 'No se pudo cargar.'); }
    setBusy(false);
  };
  return (
    <section className="section">
      <div className="panel">
        <h2>Lote de enero 2027</h2>
        {plan && <p>En la base hay {plan.total} fichas. Se añadirían {plan.nuevos} nuevas y se completaría la foto o la ubicación de {plan.completar}. {plan.repetidos} ya existen.</p>}
        <p role="status">{msg}</p>
        {plan && plan.cargadas <= 50 && <button type="button" className="btn-s" disabled={busy} onClick={go}>Cargar al directorio</button>}
      </div>
    </section>
  );
}
