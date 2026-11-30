import { addDays } from './booking';

/** Lee un calendario .ics externo (Airbnb, Booking, Google) y devuelve los días ocupados. */
export async function importedBusyDays(url: string | null | undefined): Promise<string[]> {
  if (!url || !/^https:\/\//.test(url)) return [];
  try {
    const r = await fetch(url, { next: { revalidate: 900 }, signal: AbortSignal.timeout(6000) });
    if (!r.ok) return [];
    const text = (await r.text()).replace(/\r?\n[ \t]/g, '').slice(0, 2_000_000);
    const today = new Date().toISOString().slice(0, 10);
    const limit = addDays(today, 365);
    const out = new Set<string>();
    for (const ev of text.split('BEGIN:VEVENT').slice(1)) {
      const s = ev.match(/DTSTART[^:]*:(\d{8})/);
      const e = ev.match(/DTEND[^:]*:(\d{8})/);
      if (!s) continue;
      const iso = (d: string) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
      let d = iso(s[1]);
      const end = e ? iso(e[1]) : addDays(d, 1);
      for (let n = 0; d < end && n < 60; d = addDays(d, 1), n++) if (d >= today && d <= limit) out.add(d);
    }
    return [...out];
  } catch {
    return [];
  }
}
