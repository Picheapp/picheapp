import { notFound } from 'next/navigation';
import TopBar from '@/components/TopBar';
import { ActBtn, Chip, Notice, Sec } from '@/components/Dash';
import { db, fdate, getSession, money } from '@/lib/auth';
import { tcat } from '@/lib/market';
import { acceptQuote, sendQuote, startConversation, taskAction } from '@/app/actions/more';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Servicio — Pichea' };

type Q = { id: string; pro_id: string; pro_name: string | null; amount: number; message: string; status: string; created_at: string };

const MSG: Record<string, string> = { cotizacion: 'Escribe una cantidad válida (la tarea debe estar abierta).', propia: 'No puedes cotizar tu propia tarea.' };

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
  const { data: qd } = await c.from('quotes').select('id,pro_id,pro_name,amount,message,status,created_at').eq('task_id', id).order('amount', { ascending: true });
  const quotes = (qd as Q[]) || [];
  const myQuote = quotes.find((q) => q.pro_id === se?.user.id);
  const visible = mine || se?.isAdmin ? quotes : myQuote ? [myQuote] : [];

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

      <Sec title={mine ? `Cotizaciones (${quotes.length})` : 'Cotizaciones'} last>
        {mine && quotes.length === 0 && <div className="panel"><p>Todavía no hay cotizaciones. Normalmente llegan en pocas horas.</p></div>}
        {!mine && <div className="sub">{quotes.length} profesional(es) ya cotizaron.</div>}
        <div className="list">
          {visible.map((q) => (
            <div key={q.id} className="drow">
              <div className="top">
                <span className="t">{q.pro_name || 'Profesional'}</span>
                <span className="price">{money(q.amount)}</span>
              </div>
              {q.message && <span className="m">{q.message}</span>}
              <div className="acts">
                <Chip status={q.status} />
                {mine && t.status === 'open' && q.status === 'pending' && <ActBtn action={acceptQuote} fields={{ quote_id: q.id }} label="Aceptar" kind="green" />}
              </div>
            </div>
          ))}
        </div>

        {!mine && se && t.status === 'open' && (
          <form action={sendQuote} className="form panel">
            <input type="hidden" name="task_id" value={id} />
            <h3>{myQuote ? 'Actualizar mi cotización' : 'Enviar cotización'}</h3>
            <div className="field">
              <label htmlFor="amount">Precio ($)</label>
              <input id="amount" name="amount" inputMode="decimal" required defaultValue={myQuote?.amount ?? ''} />
            </div>
            <div className="field">
              <label htmlFor="message">Mensaje</label>
              <textarea id="message" name="message" rows={3} maxLength={1000} defaultValue={myQuote?.message ?? ''} placeholder="Qué incluye, cuándo puedes, experiencia…" />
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
