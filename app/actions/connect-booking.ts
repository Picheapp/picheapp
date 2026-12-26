'use server';

import { db, notify } from '@/lib/auth';
import { formatPhone } from '@/lib/connect-card';
import { clock, slotDate } from '@/lib/connect-profile';
import { findCard, validCardId } from '@/lib/connect-server';

type Ask = { card: string; day: string; min: number; name: string; phone: string; note: string; locale: string };
export async function bookSlot(a: Ask): Promise<{ ok: boolean; message: string; again: boolean }> {
  const en = a?.locale === 'en', say = (es: string, english: string, again = false) => ({ ok: false, message: en ? english : es, again });
  const c = db(), name = String(a?.name ?? '').trim().slice(0, 100), phone = formatPhone(String(a?.phone ?? '').slice(0, 40)), note = String(a?.note ?? '').trim().slice(0, 500);
  if (!c || !validCardId(String(a?.card)) || !/^\d{4}-\d{2}-\d{2}$/.test(String(a?.day)) || !Number.isInteger(a?.min) || a.min < 0 || a.min >= 1440) return say('Escoge otra hora.', 'Please pick another time.', true);
  if (!name) return say('Escribe tu nombre.', 'Please enter your name.');
  if (!phone) return say('Revisa el teléfono. Ejemplo: 787-555-0102.', 'Please check the phone number. Example: 787-555-0102.');
  const card = await findCard({ id: a.card });
  if (!card) return say('Esta tarjeta ya no está disponible.', 'This card is no longer available.');
  const { data, error } = await c.rpc('connect_book', { p_card_id: card.id, p_starts: slotDate(a.day, a.min).toISOString(), p_name: name, p_phone: phone, p_note: note });
  // 23505: otra persona tomó la misma hora en el mismo instante.
  if (data === 'taken' || error?.code === '23505') return say('Alguien acaba de tomar esa hora. Escoge otra.', 'Someone just took that time. Please pick another.', true);
  if (data === 'closed') return say('Esa hora ya no está disponible. Escoge otra.', 'That time is no longer available. Please pick another.', true);
  if (data === 'limit') return say('Ya pediste varias citas hoy. Llama al negocio para otra.', 'You already requested several appointments today. Please call the business.');
  if (error || data !== 'ok') return say('No pudimos guardar tu cita. Intenta otra vez.', 'We could not save your appointment. Please try again.');
  const owner = await c.from('listings').select('owner_id').eq('id', card.listing_id).maybeSingle();
  await notify(owner.data?.owner_id, 'Nueva cita: ' + name + ', ' + a.day.split('-').reverse().join('/') + ' a las ' + clock(a.min), '/panel/connect?listing=' + encodeURIComponent(card.listing_id) + '&paso=booking').catch(() => {});
  return { ok: true, message: '', again: false };
}
