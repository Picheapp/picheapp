export type View = 'search' | 'category';
export type Campaign = { search: boolean; category: boolean; keyword: string; categoryId: string; blocks: number };
export type Slot = { start: string; end: string; search: boolean; category: boolean };
export const BLOCK_DAYS = 14;
export const BLOCK_OPTIONS = [1, 2, 3, 4] as const;
export const PRICE = { search: 149, category: 99, both: 219 } as const;

const words = (input: string): string[] => input.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
const dayOffset = (day: string, days: number) => new Date(Date.parse(day + 'T00:00:00Z') + days * 86400000).toISOString().slice(0, 10);

export function makeSlots(today: string): Slot[] {
  return Array.from({ length: 8 }, (_, i) => ({
    start: dayOffset(today, i * BLOCK_DAYS + 1),
    end: dayOffset(today, (i + 1) * BLOCK_DAYS),
    search: i !== 4,
    category: i !== 5,
  }));
}

export function quote(c: Campaign): number | null {
  if ((!c.search && !c.category) || !Number.isInteger(c.blocks) || c.blocks < 1 || c.blocks > 4) return null;
  if ((c.search && !words(c.keyword).length) || (c.category && !c.categoryId)) return null;
  return c.blocks * (c.search && c.category ? PRICE.both : c.search ? PRICE.search : PRICE.category);
}

export function canReserve(c: Campaign, slots: Slot[], start: number): boolean {
  if (quote(c) === null || !Number.isInteger(start) || start < 0 || start + c.blocks > slots.length) return false;
  return slots.slice(start, start + c.blocks).every(slot => (!c.search || slot.search) && (!c.category || slot.category));
}

export function matches(c: Campaign | null, view: View, input: string) {
  if (!c) return false;
  if (view === 'category') return c.category && c.categoryId === input;
  const keyword = words(c.keyword);
  const query = words(input);
  return c.search && keyword.length > 0 && keyword.every(word => query.includes(word));
}

type TrialChoice = { start: string; end: string; state: 'trial' | 'trial-conflict' | 'out-of-range' | 'needs-details' };

/** Visual ranges for the demonstration only. There is no live inventory or booking here. */
export function calendarChoices(c: Campaign, slots: Slot[]): TrialChoice[] {
  const ready = quote(c) !== null;
  return slots.map((slot, index): TrialChoice => {
    const last = ready ? slots[index + c.blocks - 1] : undefined;
    const state = !ready ? 'needs-details' : !last ? 'out-of-range' : canReserve(c, slots, index) ? 'trial' : 'trial-conflict';
    return { start: slot.start, end: last?.end ?? slot.end, state };
  });
}
