import type { db } from '@/lib/auth';
import { autoAskingPriceBench, AUTO_PRICE_WINDOW_DAYS, readComparableAuto, type AutoAskingPriceRow } from '@/lib/auto-price-comparison';

export const AUTO_PRICE_FIELDS = 'id,owner_id,category,status,title,description,price,created_at,photo_url';
const MAX_POOL = 400;

export async function classifiedAutoBenchmark(c: NonNullable<ReturnType<typeof db>>, visible: readonly AutoAskingPriceRow[]) {
  const now = Date.now();
  if (!visible.some(row => readComparableAuto(row, now))) return null;
  // Keep the reference population independent of the viewer's town/price filters.
  // Ask for one extra row: if we cannot see the complete bounded window, abstain.
  const { data, error } = await c.from('classifieds').select(AUTO_PRICE_FIELDS)
    .eq('category', 'autos').eq('status', 'approved').gte('price', 1000).lte('price', 500_000)
    .gte('created_at', new Date(now - AUTO_PRICE_WINDOW_DAYS * 86400000).toISOString())
    .order('created_at', { ascending: false }).order('id').limit(MAX_POOL + 1);
  if (error || !data || data.length > MAX_POOL) return null;
  return autoAskingPriceBench(data, now);
}
