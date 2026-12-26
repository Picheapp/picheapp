export const EVENT_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseOccurrenceInput(form: FormData) {
  const id = form.get('id');
  if (typeof id !== 'string' || !EVENT_UUID.test(id)) return null;
  const action = form.get('action');
  if (action === 'cancel') return form.get('confirm') === 'yes'
    ? { id, cancel: true, ticketType: null, price: null, capacity: null }
    : null;
  if (action !== 'edit' && action !== 'capacity') return null;
  const capacityText = form.get('capacity');
  if (typeof capacityText !== 'string' || (capacityText !== '' && (!/^[1-9]\d{0,6}$/.test(capacityText) || Number(capacityText) > 1_000_000))) return null;
  const capacity = capacityText === '' ? null : Number(capacityText);
  const ticketType = form.get('ticket_type');
  if (ticketType !== null && (typeof ticketType !== 'string' || !EVENT_UUID.test(ticketType) || action === 'capacity')) return null;
  if (action === 'capacity') return { id, cancel: false, ticketType: null, price: null, capacity };
  const price = form.get('price');
  if (typeof price !== 'string' || !/^\d{1,6}(\.\d{1,2})?$/.test(price)) return null;
  return { id, cancel: false, ticketType, price: Number(price), capacity };
}
