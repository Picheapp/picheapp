import Link from 'next/link';
import { notFound } from 'next/navigation';
import TopBar from '@/components/TopBar';
import { ActBtn, Chip, Notice, Sec } from '@/components/Dash';
import { db, fdate, getSession, money } from '@/lib/auth';
import { parseQuoteMessage, QUOTE_LIMITS } from '@/lib/service-pro-quotes';
import styles from './quote-comparison.module.css';
import { tcat } from '@/lib/market';
import { acceptQuote, sendQuote, startConversation, taskAction } from '@/app/actions/more';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Servicio — Pichea' };

type Q = { id: string; pro_id: string; pro_name: string | null; amount: number; message: string; status: string; created_at: string };

const MSG: Record<string, string> = {
  cotizacion: 'La cotización no se pudo guardar. Verifica el precio y que la tarea siga abierta.',
  propia: 'No puedes cotizar tu propia tarea.',
  aceptar: 'No se pudo confirmar la cotización. Revisa el estado antes de volver a intentar.',
};

export default async function Tarea({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ nueva?: string; cotizado?: string; error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const c = db();
  if (!c) notFound();
  const { data: t } = await c.from('tasks').select('*').eq('id', id).maybeSingle();
  if (!t) notFound();
  const se = await getSession();
  const mine = se?.user.id === t.user_id;
  const canCompare = mine || Boolean(se?.isAdmin);
  const query = c.from('quotes').select('id,pro_id,pro_name,amount,message,status,created_at').eq('task_id', id).order('amount', { ascending: true });
  const getProviderEvidence = async (quotes: Q[]) => {
    if (!se || !canCompare) return [];
    const providerIds = [...new Set(quotes.map((q) => q.pro_id))];
    if (!providerIds.length) return [];
    const { data } = await c.from('listings').select('id,name,owner_id')
      .eq('status', 'approved').eq('verified', true).eq('category', t.category).in('owner_id', providerIds)
      .order('name', { ascending: true });
    return (data || []) as { id: string; name: string; owner_id: string }[];
  };
  const [scopedQuotes, countOfAll] = await Promise.all([
    canCompare ? query : se ? query.eq('pro_id', se.user.id) : Promise.resolve({ data: null, error: null }),
    canCompare ? Promise.resolve({ count: null, error: null })
      : c.from('quotes').select('id', { count: 'exact', head: true }).eq('task_id', id),
  ]);
  const visible = (scopedQuotes.data as Q[] | null) ?? [];
  const total = canCompare ? visible.length : countOfAll.count;
  const myQuote = visible.find((q) => q.pro_id === se?.user.id);
  const editQuote = parseQuoteMessage(myQuote?.message);
  const providerEvidence = await getProviderEvidence(visible);
  const verifiedListings = new Map(providerEvidence.map(l => [l.owner_id, l]));

  return (
    <>
      <TopBar title="Servicio" back={mine ? '/perfil?tab=tareas' : '/tareas'} />
      {sp.nueva && <Notice>¡Publicado! Los profesionales te enviarán cotizaciones aquí. Te avisamos en la app.</Notice>}
      {sp.cotizado && <Notice>Cotización enviada. Te avisamos si la aceptan.</Notice>}
      {sp.error && MSG[sp.error] && <Notice kind="err">{MSG[sp.error]}</Notice>}
      <Sec>
        <div className="panel">
          <div className="row between">
            <span className="kind">{tcat(t.category)}</span>
            <Chip status={t.status} />
          </div>
          <h3 style={{ fontSize: 20 }}>{t.title}</h3>
          <p>
            {t.town || 'Puerto Rico'}
            {t.when_date ? ` · para ${fdate(t.when_date, { weekday: 'long', day: 'numeric', month: 'long' })}` : ''} · {t.budget ? `Presupuesto ${money(t.budget)}` : 'Presupuesto abierto'}
          </p>
          {t.description && <div className="info" style={{ whiteSpace: 'pre-wrap' }}>{t.description}</div>}
          {mine && t.status !== 'done' && t.status !== 'cancelled' && (
            <div className="acts" style={{ display: 'flex', gap: 8 }}>
              {t.status === 'assigned' && <ActBtn action={taskAction} fields={{ id, action: 'done' }} label="Marcar completada" kind="green" />}
              <ActBtn action={taskAction} fields={{ id, action: 'cancel' }} label="Cancelar" kind="ghost" />
            </div>
          )}
        </div>
      </Sec>

      <Sec title={mine ? `Cotizaciones (${visible.length})` : 'Cotizaciones'} last>
        {scopedQuotes.error && <Notice kind="err">No pudimos cargar las cotizaciones. Vuelve a intentar.</Notice>}
        {mine && !scopedQuotes.error && visible.length === 0 && <div className="panel"><p>Todavía no hay cotizaciones.</p></div>}
        {!mine && !canCompare && typeof total === 'number' && <div className="sub">{total} profesional(es) ya cotizaron.</div>}
        {canCompare && visible.length > 1 && <p id="quote-comparison-help" className={styles.hint}>Compara por precio, alcance y disponibilidad. En el teléfono, desliza para ver más.</p>}
        {visible.length > 0 && (
          <div
            className={styles.grid}
            role="region"
            aria-label={canCompare ? 'Comparación de cotizaciones' : 'Mi cotización'}
            aria-describedby={canCompare && visible.length > 1 ? 'quote-comparison-help' : undefined}
            tabIndex={visible.length > 1 ? 0 : undefined}
          >
            {visible.map((q) => {
              const details = parseQuoteMessage(q.message);
              const verifiedListing = verifiedListings.get(q.pro_id);
              return (
                <article key={q.id} className={styles.quote}>
                  <header className={styles.head}>
                    <h3>{q.pro_name || 'Profesional'}</h3>
                    <Chip status={q.status} />
                  </header>
                  <p className={styles.price}>{money(q.amount)}</p>
                  <dl className={styles.details}>
                    <div><dt>{details.legacy ? 'Alcance / mensaje del profesional' : 'Qué incluye'}</dt><dd>{details.scope || 'No indicado'}</dd></div>
                    <div><dt>Disponibilidad propuesta</dt><dd>{details.timing || (details.legacy && details.scope ? 'No indicada por separado; lee el mensaje.' : 'No indicada')}</dd></div>
                    {details.notes && <div><dt>Notas adicionales</dt><dd>{details.notes}</dd></div>}
                    {canCompare && (
                      <div>
                        <dt>Verificación</dt>
                        <dd>{verifiedListing ? <><Link href={`/negocio/${encodeURIComponent(verifiedListing.id)}`}>Ficha de negocio verificada: {verifiedListing.name}</Link><small>No certifica una licencia profesional.</small></> : 'No hay una ficha verificada para este servicio.'}</dd>
                      </div>
                    )}
                  </dl>
                  {mine && t.status === 'open' && q.status === 'pending' && (
                    <details className={styles.accept}>
                      <summary>Revisar aceptación</summary>
                      <p>Al aceptar, se asigna esta tarea a ese profesional. Pichea no hace un cobro aquí.</p>
                      <ActBtn action={acceptQuote} fields={{ quote_id: q.id }} label="Aceptar cotización" kind="green" />
                    </details>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {!mine && se && t.status === 'open' && (
          <form action={sendQuote} className="form panel">
            <input type="hidden" name="task_id" value={id} />
            <h3>{myQuote ? 'Actualizar mi cotización' : 'Enviar cotización'}</h3>
            <div className="field">
              <label htmlFor="amount">Precio ($)</label>
              <input id="amount" name="amount" inputMode="decimal" required defaultValue={myQuote?.amount ?? ''} />
            </div>
            <div className="field">
              <label htmlFor="quote-scope">¿Qué incluye?</label>
              <textarea id="quote-scope" name="scope" rows={3} required maxLength={QUOTE_LIMITS.scope} defaultValue={editQuote.scope} placeholder="Trabajo, materiales incluidos y exclusiones…" />
            </div>
            <div className="field">
              <label htmlFor="quote-timing">Disponibilidad propuesta</label>
              <input id="quote-timing" name="timing" maxLength={QUOTE_LIMITS.timing} defaultValue={editQuote.timing} placeholder="Ej.: martes de 9 a. m. a 12 p. m." />
            </div>
            <div className="field">
              <label htmlFor="quote-notes">Notas adicionales (opcional)</label>
              <input id="quote-notes" name="notes" maxLength={QUOTE_LIMITS.notes} defaultValue={editQuote.notes} placeholder="Ej.: garantía o condiciones" />
            </div>
            <button className="cta" type="submit" style={{ height: 48, fontSize: 15 }}>
              Enviar cotización
            </button>
          </form>
        )}
        {!mine && se && (
          <form action={startConversation}>
            <input type="hidden" name="kind" value="task" />
            <input type="hidden" name="ref" value={id} />
            <button className="cta navy" type="submit" style={{ height: 46, fontSize: 14, width: '100%' }}>
              Hacer una pregunta
            </button>
          </form>
        )}
        {!se && (
          <a href={`/entrar?next=/tareas/${id}`} className="cta" style={{ height: 48, fontSize: 15 }}>
            Entrar para cotizar
          </a>
        )}
      </Sec>
    </>
  );
}
