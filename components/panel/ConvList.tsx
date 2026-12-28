import Link from 'next/link';
import { db, fdate } from '@/lib/auth';
import SmartList from './SmartList';

type Conv = { id: string; subject: string; last_at: string };
type Msg = { conversation_id: string; sender_id: string; body: string; read: boolean };

/** Bandeja de mensajes: quién escribe, lo último que se dijo y cuáles faltan por leer. */
export default async function ConvList({ convs, uid }: { convs: Conv[]; uid: string }) {
  const c = db();
  const ids = convs.map((x) => x.id);
  const [people, last, unread] = c && ids.length ? await Promise.all([
    c.from('conversations').select('id,customer_id').in('id', ids),
    // Una conversación activa puede llenar este tope; las que queden fuera salen sin el adelanto.
    c.from('messages').select('conversation_id,sender_id,body,read').in('conversation_id', ids).order('created_at', { ascending: false }).limit(600),
    c.from('messages').select('conversation_id').in('conversation_id', ids).neq('sender_id', uid).eq('read', false).limit(1000),
  ]) : [null, null, null];
  const customers = new Map(((people?.data as { id: string; customer_id: string }[]) || []).map((x) => [x.id, x.customer_id]));
  const who = [...new Set(customers.values())];
  const names = c && who.length ? await c.from('profiles').select('id,full_name').in('id', who) : null;
  const nameOf = new Map(((names?.data as { id: string; full_name: string | null }[]) || []).map((x) => [x.id, x.full_name]));
  const lastOf = new Map<string, Msg>();
  for (const m of (last?.data as Msg[]) || []) if (!lastOf.has(m.conversation_id)) lastOf.set(m.conversation_id, m);
  const pending = new Map<string, number>();
  for (const m of (unread?.data as { conversation_id: string }[]) || []) pending.set(m.conversation_id, (pending.get(m.conversation_id) || 0) + 1);
  return (
    <SmartList placeholder="Buscar por cliente o tema">
      {convs.map((cv) => {
        const name = nameOf.get(customers.get(cv.id) || '') || 'Cliente';
        const n = pending.get(cv.id) || 0;
        const m = lastOf.get(cv.id);
        return (
          <Link key={cv.id} href={`/mensajes/${cv.id}`} className="drow zp-conv" data-unread={n > 0 || undefined}>
            <span className="zp-avatar" aria-hidden="true">{name.trim().slice(0, 1).toUpperCase()}</span>
            <span className="zp-conv-text">
              <span className="t">{name}</span>
              <span className="m">{cv.subject}</span>
              {m && <span className="zp-conv-last">{m.sender_id === uid ? 'Tú: ' : ''}{m.body.slice(0, 140)}</span>}
            </span>
            <span className="zp-conv-side">
              <span className="m">{fdate(cv.last_at, { day: 'numeric', month: 'short' })}</span>
              <span className="chip" style={n ? { background: '#FDE2E4', color: '#9B1C1C' } : { background: '#ECEFF3', color: '#4A5568' }} data-state>{n ? 'Sin leer' : 'Leído'}</span>
            </span>
          </Link>
        );
      })}
    </SmartList>
  );
}
