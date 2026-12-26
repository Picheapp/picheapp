'use client';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { bookSlot } from '@/app/actions/connect-booking';
import { useLocale } from '@/components/I18n';
import { clock, openSlots, type Schedule } from '@/lib/connect-profile';
import css from './booking.module.css';

const words = {
  es: { when: 'Escoge el día', hour: 'Escoge la hora', who: 'Tus datos', name: 'Nombre', phone: 'Teléfono o WhatsApp', note: '¿Algo que debamos saber? (opcional)', send: 'Pedir cita', sending: 'Enviando…', back: 'Cambiar fecha', none: 'No hay horas disponibles por ahora.', fail: 'No pudimos cargar las horas. Intenta otra vez.', done: 'Cita pedida', doneText: 'El negocio la confirma contigo por teléfono o WhatsApp.', close: 'Cerrar', prev: 'Mes anterior', next: 'Mes siguiente', load: 'Buscando horas…', zone: 'Hora de Puerto Rico' },
  en: { when: 'Pick a day', hour: 'Pick a time', who: 'Your details', name: 'Name', phone: 'Phone or WhatsApp', note: 'Anything we should know? (optional)', send: 'Request appointment', sending: 'Sending…', back: 'Change date', none: 'No times available right now.', fail: 'We could not load the times. Please try again.', done: 'Appointment requested', doneText: 'The business will confirm with you by phone or WhatsApp.', close: 'Close', prev: 'Previous month', next: 'Next month', load: 'Finding times…', zone: 'Puerto Rico time' },
};
export default function BookingSheet({ cardId, schedule, title, color, onClose }: { cardId: string | null; schedule: Schedule; title: string; color: CSSProperties; onClose: () => void }) {
  const { locale } = useLocale(), w = words[locale], box = useRef<HTMLDialogElement>(null);
  const [slots, setSlots] = useState<Record<string, number[]> | null>(null), [failed, setFailed] = useState(false), [round, setRound] = useState(0);
  const [month, setMonth] = useState(''), [day, setDay] = useState(''), [min, setMin] = useState<number | null>(null);
  const [state, setState] = useState<'pick' | 'sending' | 'done'>('pick'), [error, setError] = useState('');
  useEffect(() => { const d = box.current; d?.showModal(); return () => d?.close(); }, []);
  useEffect(() => {
    let live = true;
    setFailed(false);
    const load = cardId ? fetch('/connect/c/' + cardId + '/slots', { cache: 'no-store' }).then(r => r.ok ? r.json() : Promise.reject()) : Promise.resolve(openSlots(schedule, []));
    load.then((s: Record<string, number[]>) => { if (live) { setSlots(s); setMonth(m => m || (Object.keys(s)[0] ?? '').slice(0, 7)); } }).catch(() => live && setFailed(true));
    return () => { live = false; };
  }, [cardId, schedule, round]);
  const months = useMemo(() => [...new Set(Object.keys(slots ?? {}).map(d => d.slice(0, 7)))], [slots]);
  const lang = locale === 'en' ? 'en-US' : 'es-PR', show = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(lang, { ...o, timeZone: 'UTC' }).format(new Date(d + 'T12:00:00Z'));
  const time = (m: number) => locale === 'en' ? clock(m).replace('a. m.', 'AM').replace('p. m.', 'PM') : clock(m);
  const [y, mo] = month.split('-').map(Number), blanks = month ? new Date(Date.UTC(y, mo - 1, 1)).getUTCDay() : 0, count = month ? new Date(Date.UTC(y, mo, 0)).getUTCDate() : 0, at = months.indexOf(month);
  async function submit(f: FormData) {
    if (min === null) return;
    setState('sending'); setError('');
    const r = cardId ? await bookSlot({ card: cardId, day, min, name: String(f.get('name')), phone: String(f.get('phone')), note: String(f.get('note') ?? ''), locale }).catch(() => ({ ok: false, message: w.fail, again: false })) : { ok: true, message: '', again: false };
    if (r.ok) return setState('done');
    setState('pick'); setError(r.message);
    if (r.again) { setMin(null); setRound(n => n + 1); }
  }
  return <dialog ref={box} className={css.sheet} onClose={onClose} onClick={e => { if (e.target === box.current) onClose(); }} aria-label={title} style={{ '--c': color.background, '--f': color.color } as CSSProperties}>
    <div className={css.body}>
      <div className={css.top}><h2>{state === 'done' ? w.done : title}</h2><button type="button" onClick={onClose} aria-label={w.close}>✕</button></div>
      {state === 'done' ? <div className={css.done} role="status"><p className={css.big}>{show(day, { weekday: 'long', day: 'numeric', month: 'long' })}, {time(min!)}</p><p>{w.doneText}</p><button type="button" className={css.send} onClick={onClose}>{w.close}</button></div>
        : failed ? <p>{w.fail} <button type="button" className={css.plain} onClick={() => setRound(n => n + 1)}>↻</button></p>
        : !slots ? <p role="status">{w.load}</p>
        : !months.length ? <p>{w.none}</p>
        : <>
          {error && <p role="alert" className={css.error}>{error}</p>}
          {min === null ? <>
            <div className={css.month}><button type="button" disabled={at <= 0} onClick={() => { setMonth(months[at - 1]); setDay(''); }} aria-label={w.prev}>‹</button><strong>{show(month + '-01', { month: 'long', year: 'numeric' })}</strong><button type="button" disabled={at >= months.length - 1} onClick={() => { setMonth(months[at + 1]); setDay(''); }} aria-label={w.next}>›</button></div>
            <div className={css.grid} role="group" aria-label={w.when}>{[0, 1, 2, 3, 4, 5, 6].map(d => <small key={d} aria-hidden="true">{show('2026-02-0' + (d + 1), { weekday: 'narrow' })}</small>)}{Array.from({ length: blanks }, (_, i) => <span key={'b' + i} />)}
              {Array.from({ length: count }, (_, i) => { const d = month + '-' + String(i + 1).padStart(2, '0'), free = Boolean(slots[d]); return <button key={d} type="button" disabled={!free} aria-pressed={day === d} aria-label={show(d, { weekday: 'long', day: 'numeric', month: 'long' })} onClick={() => setDay(d)}>{i + 1}</button>; })}</div>
            {day && slots[day] ? <><h3>{w.hour}</h3><div className={css.times}>{slots[day].map(m => <button key={m} type="button" onClick={() => { setMin(m); setError(''); }}>{time(m)}</button>)}</div></> : <p className={css.hint}>{w.when}</p>}
            <p className={css.hint}>{w.zone}</p>
          </> : <form action={submit}>
            <p className={css.big}>{show(day, { weekday: 'long', day: 'numeric', month: 'long' })}, {time(min)} <button type="button" className={css.plain} onClick={() => setMin(null)}>{w.back}</button></p>
            <label>{w.name}<input name="name" autoComplete="name" maxLength={100} required /></label><label>{w.phone}<input name="phone" type="tel" autoComplete="tel" maxLength={40} placeholder="787-555-0102" required /></label><label>{w.note}<textarea name="note" rows={2} maxLength={500} /></label>
            <button type="submit" className={css.send} disabled={state === 'sending'}>{state === 'sending' ? w.sending : w.send}</button>
          </form>}
        </>}
    </div>
  </dialog>;
}
