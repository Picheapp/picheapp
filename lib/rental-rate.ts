type Rate = {
  booking_mode?: string | null;
  bookable?: boolean | null;
  price_day?: number | null;
  price_weekend?: number | null;
  price_from?: number | null;
};
const positive = (v?: number | null) => v != null && Number.isFinite(Number(v)) && Number(v) > 0;
export function rentalRate(l: Rate) {
  if (!l.bookable) return null;
  const range = l.booking_mode === 'range';
  if (range ? !positive(l.price_day) : !positive(l.price_from)) return null;
  const rate = range
    ? Math.min(Number(l.price_day), positive(l.price_weekend) ? Number(l.price_weekend) : Infinity)
    : Number(l.price_from);
  const amount = new Intl.NumberFormat('es-PR', { style: 'currency', currency: 'USD', minimumFractionDigits: rate % 1 ? 2 : 0 }).format(rate);
  const unit = range ? 'noche o día' : l.booking_mode === 'slot' ? 'turno' : 'día';
  return { label: `Desde ${amount} / ${unit}`, marker: `${amount}+` };
}
