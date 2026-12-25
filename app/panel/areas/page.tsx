import Link from 'next/link';
import CatIcon from '@/components/CatIcon';
import { Sec } from '@/components/Dash';
import { T } from '@/components/I18n';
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
      subtitle={<T es="Escoge lo que quieres hacer en Pichea" en="Choose what you want to do on Pichea" />}
      ok={sp.ok ? <T es="Listo. Tu menú ya muestra solo lo que escogiste." en="Done. Your menu now shows only what you chose." /> : null}
      error={
        sp.error === 'permiso' ? (
          <T es="No tienes acceso a ese negocio." en="You don’t have access to that business." />
        ) : sp.error ? (
          <T es="No se pudo guardar. Intenta otra vez." en="We couldn’t save. Try again." />
        ) : null
      }
      empty={!l}
    >
      {l && (
        <Sec title="¿Qué quieres hacer en Pichea?" last>
          {listings.length > 1 && (
            <form action="/panel/areas" method="get" className={styles.picker}>
              <label htmlFor="areas-negocio">
                <T es="Negocio" en="Business" />
              </label>
              <select id="areas-negocio" name="negocio" defaultValue={l.id}>
                {listings.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
              <button className="btn-s ghost" type="submit">
                <T es="Cambiar" en="Switch" />
              </button>
            </form>
          )}
          <p className={styles.intro}>
            {saved ? (
              <T es={`Esto es lo que ${l.name} usa ahora.`} en={`This is what ${l.name} uses now.`} />
            ) : (
              <T
                es={`Marcamos lo que suele usar un negocio como ${l.name}. Cámbialo como quieras.`}
                en={`We checked what a business like ${l.name} usually uses. Change it however you like.`}
              />
            )}{' '}
            <T
              es="El menú de tu panel muestra solo estas herramientas, más lo básico (perfil, estadísticas, facturas, equipo y mensajes)."
              en="Your dashboard menu shows only these tools, plus the basics (profile, analytics, invoices, team and messages)."
            />
          </p>
          <form action={saveAreas} className={styles.form}>
            <input type="hidden" name="listing_id" value={l.id} />
            <div className={styles.grid}>
              {AREAS.map((a) => (
                <label key={a.key} className={styles.option}>
                  <input type="checkbox" name="modulos" value={a.key} defaultChecked={current.includes(a.key)} />
                  <span className={styles.icon} aria-hidden="true">
                    <CatIcon name={a.icon} size={22} />
                  </span>
                  <span className={styles.text}>
                    <b>
                      <T es={a.label} en={a.en.label} />
                      {'pro' in a && a.pro && <em className={styles.pro}>Pro</em>}
                    </b>
                    <small>
                      <T es={a.desc} en={a.en.desc} />
                    </small>
                    {'pro' in a && a.pro && !paid && (
                      <small className={styles.note}>
                        <T es="Se activa con el plan Pro o Premium." en="Unlocks with the Pro or Premium plan." />
                      </small>
                    )}
                    {a.key === 'market' && (
                      <small>
                        <T es="Se maneja en" en="Managed in" />{' '}
                        <Link href="/vender">
                          <T es="Vendedor" en="Seller" />
                        </Link>
                        .
                      </small>
                    )}
                  </span>
                </label>
              ))}
            </div>
            <button className="cta" type="submit">
              <T es="Guardar herramientas" en="Save tools" />
            </button>
          </form>
        </Sec>
      )}
    </PanelShell>
  );
}
