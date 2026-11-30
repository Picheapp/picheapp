import Link from 'next/link';
import TopBar from '@/components/TopBar';
import { Empty, Notice, Sec } from '@/components/Dash';
import AutoRefresh from '@/components/AutoRefresh';
import { db, ftime, requireSession } from '@/lib/auth';
import { startConversation } from '@/app/actions/more';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Mensajes — Pichea' };

type Conv = { id: string; kind: string; subject: string; customer_id: string; owner_id: string; last_at: string };
type Msg = { conversation_id: string; body: string; sender_id: string; read: boolean; created_at: string };

const ERR: Record<string, string> = {
  destino: 'No encontramos a quién enviarle el mensaje.',
  propio: 'Ese anuncio o negocio es tuyo.',
};

export default async function Mensajes({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const se = await requireSession('/mensajes');
  const c = db();
  let convs: Conv[] = [];
  const last: Record<string, Msg> = {};
  const unread: Record<string, number> = {};
  if (c) {
    const { data } = await c
      .from('conversations')
      .select('id,kind,subject,customer_id,owner_id,last_at')
      .or(`customer_id.eq.${se.user.id},owner_id.eq.${se.user.id}`)
      .order('last_at', { ascending: false })
      .limit(60);
    convs = (data as Conv[]) || [];
    if (convs.length) {
      const { data: ms } = await c
        .from('messages')
        .select('conversation_id,body,sender_id,read,created_at')
        .in('conversation_id', convs.map((x) => x.id))
        .order('created_at', { ascending: false })
        .limit(500);
      for (const m of (ms as Msg[]) || []) {
        if (!last[m.conversation_id]) last[m.conversation_id] = m;
        if (!m.read && m.sender_id !== se.user.id) unread[m.conversation_id] = (unread[m.conversation_id] || 0) + 1;
      }
    }
  }

  return (
    <>
      <AutoRefresh every={8000} />
      <TopBar title="Mensajes" back="/perfil" />
      {error && ERR[error] && <Notice kind="err">{ERR[error]}</Notice>}
      <Sec last>
        {convs.length === 0 ? (
          <Empty cta={{ href: '/explorar', label: 'Explorar negocios' }}>
            Aquí verás tus conversaciones con negocios, vendedores y profesionales.
          </Empty>
        ) : (
          <div className="list">
            {convs.map((cv) => {
              const m = last[cv.id];
              const role = cv.owner_id === se.user.id ? 'Cliente' : cv.kind === 'listing' ? 'Negocio' : cv.kind === 'classified' ? 'Vendedor' : cv.kind === 'task' ? 'Tarea' : 'Soporte';
              return (
                <Link key={cv.id} href={`/mensajes/${cv.id}`} className="drow">
                  <div className="top">
                    <span className="t">{cv.subject}</span>
                    {unread[cv.id] ? <span className="chip" style={{ background: '#F52235', color: '#fff' }}>{unread[cv.id]}</span> : <span className="m">{ftime(cv.last_at)}</span>}
                  </div>
                  <span className="m">
                    {role} · {m ? `${m.sender_id === se.user.id ? 'Tú: ' : ''}${m.body.slice(0, 70)}` : 'Sin mensajes'}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
        <form action={startConversation}>
          <input type="hidden" name="kind" value="support" />
          <input type="hidden" name="ref" value="soporte" />
          <button className="cta navy" type="submit" style={{ height: 46, fontSize: 14, width: '100%' }}>
            Escribir a soporte Pichea
          </button>
        </form>
      </Sec>
    </>
  );
}
