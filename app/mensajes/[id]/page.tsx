import { notFound } from 'next/navigation';
import TopBar from '@/components/TopBar';
import AutoRefresh from '@/components/AutoRefresh';
import { db, ftime, requireSession } from '@/lib/auth';
import { sendMessage } from '@/app/actions/more';
import Composer from './Composer';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Chat — Pichea' };

type Msg = { id: string; body: string; sender_id: string; created_at: string };

export default async function Chat({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const se = await requireSession(`/mensajes/${id}`);
  const c = db();
  if (!c) notFound();
  const { data: cv } = await c.from('conversations').select('*').eq('id', id).maybeSingle();
  if (!cv || (cv.customer_id !== se.user.id && cv.owner_id !== se.user.id)) notFound();
  const { data } = await c.from('messages').select('id,body,sender_id,created_at').eq('conversation_id', id).order('created_at', { ascending: true }).limit(300);
  const msgs = (data as Msg[]) || [];
  await c.from('messages').update({ read: true }).eq('conversation_id', id).neq('sender_id', se.user.id).eq('read', false);
  const back = cv.kind === 'listing' ? `/negocio/${cv.ref}` : cv.kind === 'classified' ? `/clasificados/${cv.ref}` : cv.kind === 'task' ? `/tareas/${cv.ref}` : '/mensajes';

  return (
    <>
      <AutoRefresh every={4000} />
      <TopBar title={cv.subject || 'Chat'} back="/mensajes" />
      <div className="chat">
        <a href={back} className="sub" style={{ alignSelf: 'center', marginBottom: 6 }}>
          Ver {cv.kind === 'listing' ? 'negocio' : cv.kind === 'classified' ? 'anuncio' : cv.kind === 'task' ? 'tarea' : 'mensajes'} ↗
        </a>
        {msgs.length === 0 && <div className="empty">Escribe el primer mensaje.</div>}
        {msgs.map((m) => (
          <div key={m.id} className={`bubble${m.sender_id === se.user.id ? ' me' : ''}`}>
            {m.body}
            <small>{ftime(m.created_at)}</small>
          </div>
        ))}
        <div id="end" />
      </div>
      <Composer id={id} action={sendMessage} />
    </>
  );
}
