'use server';

import { redirect } from 'next/navigation';
import { db, notify, requireSession } from '@/lib/auth';

const isId = (v: string) => /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);

export async function blockChatPeer(form: FormData) {
  const thread = String(form.get('thread') || '');
  const action = String(form.get('action') || '');
  if (!isId(thread) || !['block','unblock'].includes(action)) redirect('/mensajes');
  const back = '/mensajes/' + thread;
  const session = await requireSession(back);
  const c = db();
  if (!c) redirect(back + '?estado=error');
  const { data, error } = await c.rpc('pichea_chat_safety', { p_thread: thread, p_actor: session.user.id, p_action: action });
  if (error || (action === 'block' && data !== 'blocked-by-you')) redirect(back + '?estado=error');
  redirect(back);
}

export async function reportChatMessage(form: FormData) {
  const thread = String(form.get('thread') || '');
  const message = String(form.get('message') || '');
  const reason = String(form.get('reason') || '');
  if (!isId(thread) || !isId(message)) redirect('/mensajes');
  const back = '/mensajes/' + thread;
  const session = await requireSession(back);
  const user = session.user.id;
  const c = db();
  if (!c || !['acoso','spam','inapropiado'].includes(reason)) redirect(back + '?estado=error');
  const { data: cv } = await c.from('conversations').select('customer_id,owner_id').eq('id',thread).maybeSingle();
  if (!cv || (cv.customer_id !== user && cv.owner_id !== user)) redirect('/mensajes');
  const peer = cv.customer_id === user ? cv.owner_id : cv.customer_id;
  const { data: msg } = await c.from('messages').select('body').eq('id',message)
    .eq('conversation_id',thread).eq('sender_id',peer).maybeSingle();
  if (!msg) redirect(back + '?estado=error');
  const { error } = await c.from('reports').insert({
    kind: 'chat-message', ref: message, user_id: user, reason, details: String(msg.body).slice(0,2000),
  });
  if (error && error.code !== '23505') redirect(back + '?estado=error');
  if (!error) {
    const { data: mods } = await c.from('profiles').select('id').in('role',['admin','sysadmin']).eq('banned',false).limit(25);
    await Promise.allSettled((mods || []).map((mod) => notify(mod.id,'Nuevo reporte de chat','/admin?tab=reportes')));
  }
  redirect(back + '?estado=reportado');
}
