export function saleBreakdown(amount: number) {
  const base = Math.round(amount * 100);
  if (!Number.isSafeInteger(base) || base < 0) throw new Error('Importe inválido');
  const fee = Math.round(base / 10);
  return { fee, total: (base + fee) / 100 };
}
