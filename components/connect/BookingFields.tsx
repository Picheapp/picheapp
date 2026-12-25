'use client';
import { useState } from 'react';
import { SLOTS, clock } from '@/lib/connect-profile';
import type { BookingMode, BookingRow } from '@/lib/connect-booking';
import css from './editor.module.css';

const week = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const half = Array.from({ length: 49 }, (_, i) => i * 30);
export default function BookingFields({ row, pichea }: { row: BookingRow | null; pichea: boolean }) {
  const [mode, setMode] = useState<BookingMode>(row?.mode ?? 'calendar');
  const at = (m: number) => m === 1440 ? '12:00 a. m. (medianoche)' : clock(m);
  return <>
    <label className="field">Qué abre el botón<select name="mode" value={mode} onChange={e => setMode(e.target.value as BookingMode)}><option value="calendar">Un calendario en mi tarjeta</option><option value="link">Mi propio sistema de citas</option>{(pichea || mode === 'pichea') && <option value="pichea">Mis reservas de Pichea</option>}</select></label>
    {mode === 'link' && <label className="field">Enlace de tus citas<input name="href" type="url" maxLength={1024} required placeholder="https://" defaultValue={row?.href ?? ''} /></label>}
    {mode === 'pichea' && !pichea && <p className="sub">Las reservas de Pichea están apagadas. Mientras sigan así, el botón no sale.</p>}
    <div hidden={mode !== 'calendar'}>
      <fieldset className={css.set}><legend>Días que das citas</legend><div className={css.row}>{[1, 2, 3, 4, 5, 6, 0].map(d => <label key={d} className={css.chip}><input type="checkbox" name="days" value={d} defaultChecked={(row?.days ?? [1, 2, 3, 4, 5]).includes(d)} />{week[d][0].toUpperCase() + week[d].slice(1)}</label>)}</div></fieldset>
      <label className="field">Desde<select name="start_min" defaultValue={row?.start_min ?? 540}>{half.slice(0, 48).map(m => <option key={m} value={m}>{at(m)}</option>)}</select></label>
      <label className="field">Hasta<select name="end_min" defaultValue={row?.end_min ?? 1020}>{half.slice(1).map(m => <option key={m} value={m}>{at(m)}</option>)}</select></label>
      <label className="field">Duración de cada cita<select name="slot_min" defaultValue={row?.slot_min ?? 30}>{SLOTS.map(m => <option key={m} value={m}>{m < 60 ? m + ' minutos' : m === 60 ? '1 hora' : m === 90 ? '1 hora y media' : '2 horas'}</option>)}</select></label>
      <p className="sub">Tu cliente escoge fecha y hora. Una hora ocupada deja de salir. Tú confirmas o cancelas la cita aquí mismo.</p>
    </div>
  </>;
}
