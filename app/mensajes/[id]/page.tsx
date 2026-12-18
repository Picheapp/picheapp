import { notFound } from 'next/navigation';
import TopBar from '@/components/TopBar';
import AutoRefresh from '@/components/AutoRefresh';
import { db, ftime, requireSession } from '@/lib/auth';
import { sendMessage } from '@/app/actions/more';
import { blockChatPeer, reportChatMessage } from '@/app/actions/chatSafety';
import Composer from './Composer';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Chat — Pichea' };

type Msg = { id: string; body: string; sender_id: string; created_at: string };

export default async function Chat({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ estado?: string }> }) {
  const { id } = await params;
  const se = await requireSession(`/mensajes/${id}`);
  const c = db();
  if (!c) notFound();
  const { data: cv } = await c.from('conversations').select('*').eq('id', id).maybeSingle();
  if (!cv || (cv.customer_id !== se.user.id && cv.owner_id !== se.user.id)) notFound();
  const { estado } = await searchParams;
  const { data: safety } = await c.rpc('pichea_chat_safety', { p_thread: id, p_actor: se.user.id, p_action: 'status' });
  const { data } = await c.from('messages').select('id,body,sender_id,created_at').eq('conversation_id', id).order('created_at', { ascending: true }).limit(300);
  const msgs = (data as Msg[]) || [];
  await c.from('messages').update({ read: true }).eq('conversation_id', id).neq('sender_id', se.user.id).eq('read', false);
  const back = cv.kind === 'listing' ? `/negocio/${cv.ref}` : cv.kind === 'classified' ? `/clasificados/${cv.ref}` : cv.kind === 'task' ? `/tareas/${cv.ref}` : '/mensajes';

  return (
    <>
      <AutoRefresh every={4000} />
      <TopBar title={cv.subject || 'Chat'} back="/mensajes" />
      <div className="chat">
        {(safety === 'open' || safety === 'blocked-by-you' || safety === 'unavailable') && (
          <form action={blockChatPeer}>
            <input type="hidden" name="thread" value={id} />
            <button className="btn-s" name="action" value={safety === 'blocked-by-you' ? 'unblock' : 'block'}>
              {safety === 'blocked-by-you' ? 'Desbloquear usuario' : 'Bloquear usuario'}
            </button>
          </form>
        )}
        {estado === 'reportado' && <p role="status">Reporte recibido por el equipo de Pichea.</p>}
        {estado === 'error' && <p role="alert">No se pudo guardar el cambio. Inténtalo de nuevo.</p>}
        {estado === 'no-disponible' && <p role="alert">No se pudo enviar el mensaje.</p>}
        <a href={back} className="sub" style={{ alignSelf: 'center', marginBottom: 6 }}>
          Ver {cv.kind === 'listing' ? 'negocio' : cv.kind === 'classified' ? 'anuncio' : cv.kind === 'task' ? 'tarea' : 'mensajes'} ↗
        </a>
        {msgs.length === 0 && safety === 'open' && <div className="empty">Escribe el primer mensaje.</div>}
        {msgs.map((m) => (
          <div key={m.id} className={`bubble${m.sender_id === se.user.id ? ' me' : ''}`}>
            {m.body}
            <small>{ftime(m.created_at)}</small>
            {m.sender_id !== se.user.id && (
              <details>
                <summary>Reportar mensaje</summary>
                <form action={reportChatMessage}>
                  <input type="hidden" name="thread" value={id} />
                  <input type="hidden" name="message" value={m.id} />
                  <label>
                    Motivo
                    <select name="reason" required defaultValue="">
                      <option value="" disabled>Escoge un motivo</option>
                      <option value="acoso">Acoso o amenazas</option>
                      <option value="spam">Spam o fraude</option>
                      <option value="inapropiado">Contenido inapropiado</option>
                    </select>
                  </label>
                  <p>Solo se comparte este mensaje con moderación.</p>
                  <button className="btn-s" type="submit">Enviar reporte</button>
                </form>
              </details>
            )}
          </div>
        ))}
        <div id="end" />
      </div>
      {safety === 'open' ? <Composer id={id} action={sendMessage} /> : <p className="notice">El envío de mensajes no está disponible.</p>}
    </>
  );
}
