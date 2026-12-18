'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { audit, db, requireSys } from '@/lib/auth';
import { appleConfig, appleRevoke } from '@/lib/apple-revocation';

const panel = '/sistema/privacidad';
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export async function processAppleRevocation(form: FormData) {
  const se = await requireSys();
  const id = String(form.get('requestId') ?? '');
  const c = db();
  if (!c || !/^\d{1,18}$/.test(id)) redirect(panel + '?estado=error');
  const { data:req,error } = await c.from('audit_log').select('actor')
    .eq('id',id).eq('action','privacy.request.delete').maybeSingle();
  if (error || typeof req?.actor !== 'string' || !uuid.test(req.actor)) redirect(panel + '?estado=error');
  const userId = req.actor;
  const { error: queued } = await c.from('apple_revocation_tokens')
    .update({state:'pending',updated_at:new Date().toISOString()}).eq('user_id',userId).eq('state','active');
  if (queued) redirect(panel + '?estado=error');
  const { data: row, error: readError } = await c.from('apple_revocation_tokens')
    .select('state,token_ciphertext').eq('user_id',userId).maybeSingle();
  if (readError) redirect(panel + '?estado=error');
  if (!row) redirect(panel + '?estado=sin-token');
  if (row.state === 'revoked') redirect(panel + '?estado=revocado');
  if (row.state !== 'pending' || !row.token_ciphertext) redirect(panel + '?estado=error');
  try {
    await appleRevoke(row.token_ciphertext, userId, appleConfig());
  } catch {
    // The encrypted retry record stays in place even if the application's account is deleted.
    redirect(panel + '?estado=pendiente');
  }
  const { error: saved } = await c.from('apple_revocation_tokens')
    .update({state:'revoked',token_ciphertext:null,updated_at:new Date().toISOString()})
    .eq('user_id',userId).eq('state','pending').eq('token_ciphertext',row.token_ciphertext);
  if (saved) redirect(panel + '?estado=pendiente');
  await audit(se.user.id,'privacy.apple.revoked',id);
  revalidatePath(panel);
  redirect(panel + '?estado=revocado');
}
