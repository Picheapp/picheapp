'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { audit, db, requireSession } from '@/lib/auth';
import { EVENT_UUID, parseOccurrenceInput } from '@/lib/event-occurrence-input';

export async function updateEventOccurrence(form: FormData) {
  const raw = form.get('id');
  if (typeof raw !== 'string' || !EVENT_UUID.test(raw)) return;
  const href = `/panel/evento/${raw}`;
  const se = await requireSession(href);
  const input = parseOccurrenceInput(form);
  if (!input) redirect(`${href}?r=invalid`);
  const c = db();
  if (!c) redirect(`${href}?r=unavailable`);
  const { data, error } = await c.rpc('pichea_update_event_occurrence', {
    p_event: input.id, p_actor: se.user.id, p_admin: se.isAdmin,
    p_ticket_type: input.ticketType, p_price: input.price, p_capacity: input.capacity, p_cancel: input.cancel,
  });
  if (error) redirect(`${href}?r=unavailable`);
  if (data === 'saved' || data === 'cancelled') {
    await audit(se.user.email, `event.occurrence.${data}`, raw);
    revalidatePath('/admin');
    revalidatePath('/panel');
    revalidatePath('/eventos');
    revalidatePath(`/eventos/${raw}`);
  }
  const result = ['saved', 'cancelled', 'closed', 'active', 'capacity', 'invalid', 'missing'].includes(data) ? data : 'unavailable';
  redirect(`${href}?r=${result}`);
}
