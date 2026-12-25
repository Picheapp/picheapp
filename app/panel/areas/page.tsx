import Link from 'next/link';
import { Sec } from '@/components/Dash';
import { requireSession } from '@/lib/auth';
import { AREAS, cleanAreas, suggestAreas } from '@/lib/business-areas';
import { managedListings } from '@/lib/fsm-data';
import { activePlan } from '@/lib/plans';
import { saveAreas } from '@/app/actions/areas';
import PanelShell from '../PanelShell';
import styles from './areas.module.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Herramientas del negocio — Pichea', robots: { index: false, follow: false } };

export default async function Areas({ searchParams }: { searchParams: Promise<{ negocio?: string; ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const se = await requireSession('/panel/areas');
  const listings = await managedListings(se);
  const l = listings.find((x) => x.id === sp.negocio) ?? listings[0];
  const saved = l && Array.isArray(l.modules) && l.modules.length ? cleanAreas(l.modules) : null;
  const current = l ? saved ?? suggestAreas(l) : [];
  const paid = l ? se.isAdmin || activePlan(l.plan, l.plan_until) !== 'free' : false;

  return (
    <PanelShell
      se={se}
      tab="areas"
      subtitle="Escoge lo que quieres hacer en Pichea"
      ok={sp.ok ? 'Listo. Tu menú ya muestra solo lo que escogiste.' : null}
      error={sp.error ? (sp.error === 'permiso' ? 'No tienes acceso a ese negocio.' : 'No se pudo guardar. Intenta otra vez.') : null}
      empty={!l}
    >
      {l && (
        <Sec title="¿Qué quieres hacer en Pichea?" last>
          {listings.length > 1 && (
            <form action="/panel/areas" method="get" className="row gap-8" style={{ marginBottom: 12, flexWrap: 'wrap' }}>
              <label htmlFor="areas-negocio" className="sub">
                Negocio
              </label>
              <select id="areas-negocio" name="negocio" defaultValue={l.id} style={{ minHeight: 38, borderRadius: 8 }}>
                {listings.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
              <button className="btn-s ghost" type="submit">
                Cambiar
              </button>
            </form>
          )}
          <p className="sub" style={{ marginTop: 0 }}>
            {saved ? `Esto es lo que ${l.name} usa ahora.` : `Marcamos lo que suele usar un negocio como ${l.name}. Cámbialo como quieras.`} El menú de tu panel muestra solo estas herramientas, más lo básico (perfil, estadísticas, facturas, equipo y mensajes).
          </p>
          <form action={saveAreas} className={styles.form}>
            <input type="hidden" name="listing_id" value={l.id} />
            <div className={styles.grid}>
              {AREAS.map((a) => (
                <label key={a.key} className={styles.option}>
                  <input type="checkbox" name="modulos" value={a.key} defaultChecked={current.includes(a.key)} />
                  <span>
                    <b>
                      {a.label}
                      {'pro' in a && a.pro && <em className={styles.pro}>Pro</em>}
                    </b>
                    <small>{a.desc}</small>
                    {'pro' in a && a.pro && !paid && <small className={styles.note}>Se activa con el plan Pro o Premium.</small>}
                    {a.key === 'market' && (
                      <small>
                        Se maneja en <Link href="/vender">Vendedor</Link>.
                      </small>
                    )}
                  </span>
                </label>
              ))}
            </div>
            <button className="cta" type="submit">
              Guardar herramientas
            </button>
          </form>
        </Sec>
      )}
    </PanelShell>
  );
}
