import { demoRestaurants, sandboxDays, type Restaurant } from './engine.mjs';

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[s] ?? s));
const dateFormat = new Intl.DateTimeFormat('es-PR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });
const dateLabel = (s: string) => dateFormat.format(new Date(s + 'T00:00:00Z'));

const CSS = `
* { box-sizing:border-box }
body { margin:0; background:var(--wash); color:#1c2422; font:16px/1.45 system-ui,-apple-system,sans-serif }
main { width:min(100% - 28px,600px); margin:clamp(14px,7vw,54px) auto 22px }
.demo { display:flex; align-items:center; justify-content:space-between; gap:6px 12px; flex-wrap:wrap; margin:0 0 12px; font-size:12px }
.demo b { text-transform:uppercase; letter-spacing:.08em; color:#414f49 }
.demo a { color:var(--brand); font-weight:750; text-underline-offset:3px; padding:5px 0; display:inline-block }
.surface { border-radius:22px; background:#fff; overflow:hidden; box-shadow:0 9px 24px #24362917; border:1px solid var(--accent) }
header { position:relative; background:var(--brand); color:#fff; padding:clamp(18px,6vw,36px); display:grid; gap:10px }
.brand { display:flex; gap:11px; align-items:center }
.logo { display:inline-grid; place-items:center; width:48px; height:48px; background:var(--accent); color:var(--brand); font-weight:850; border-radius:15px; letter-spacing:.05em }
.kicker { font-size:12px; letter-spacing:.08em; text-transform:uppercase; font-weight:750 }
h1 { margin:1px 0 2px; line-height:1.05; font-size:clamp(27px,8vw,42px); letter-spacing:-.04em }
p { margin:0 }
.place { font-size:13px; opacity:.92 }
form { padding:clamp(16px,5vw,26px); display:grid; gap:14px }
.fields { display:grid; grid-template-columns:minmax(0,1.6fr) minmax(0,1fr); gap:12px }
label, legend { font-weight:750; font-size:14px }
select { display:block; width:100%; min-height:47px; margin-top:5px; padding:8px; border:1px solid #cad5d0; border-radius:9px; color:inherit; background:white; font:inherit }
select:focus-visible, button:focus-visible, a:focus-visible, .radio input:focus-visible + span { outline:2px solid var(--brand); outline-offset:2px }
fieldset { margin:0; border:0; padding:0; min-inline-size:0 }
.times { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,102px),1fr)); gap:7px; margin-top:7px }
.radio { position:relative }
.radio input { position:absolute; opacity:0; pointer-events:none }
.radio span { display:grid; place-items:center; min-height:46px; background:var(--wash); border:1px solid var(--accent); border-radius:9px; cursor:pointer; font-size:13px }
.radio input:checked + span { background:var(--brand); color:white }
button { min-height:46px; border:1px solid var(--brand); border-radius:9px; background:var(--brand); color:#fff; font:750 15px system-ui; cursor:pointer; padding:7px 10px }
button:disabled { opacity:.55; cursor:not-allowed }
button.secondary { color:var(--brand); background:white }
#status { font-size:14px; color:#395347; min-height:18px }
#status[data-error=true] { color:#9b2929 }
.note { border-top:1px solid var(--accent); padding:13px clamp(16px,5vw,26px); font-size:12px; color:#475451 }
@media(max-width:355px) { .fields { grid-template-columns:1fr } }
`;

const SCRIPT = `
import { createSandbox } from '/prueba-reservas/fixture-engine';
const form = document.querySelector('form');
const date = document.querySelector('#date');
const party = document.querySelector('#party');
const times = document.querySelector('.times');
const message = document.querySelector('#status');
const reserve = document.querySelector('#reserve');
const cancel = document.querySelector('#cancel');
const restaurant = form.dataset.restaurant;
const engine = createSandbox({ clock: Date.now, id: () => crypto.randomUUID() });
let current = null;
const timeText = time => { const [h,m] = time.split(':').map(Number); return (h%12 || 12) + ':' + String(m).padStart(2,'0') + (h<12?' a. m.':' p. m.'); };
function announce(text,error=false) { message.textContent=text; message.dataset.error=String(error); }
function render() {
  const result = engine.availability(restaurant,date.value,Number(party.value));
  times.replaceChildren();
  reserve.disabled=true;
  if (current) return;
  if (!result.ok || !result.value.length) {
    const p=document.createElement('p');
    p.textContent='No hay horarios para este grupo en esa fecha de prueba.';
    times.append(p);
    return;
  }
  for (const time of result.value) {
    const label=document.createElement('label'); label.className='radio';
    const input=document.createElement('input'); input.type='radio'; input.name='time'; input.value=time;
    const span=document.createElement('span'); span.textContent=timeText(time);
    label.append(input,span); times.append(label);
  }
}
date.addEventListener('change',()=>{ announce(''); render(); });
party.addEventListener('change',()=>{ announce(''); render(); });
times.addEventListener('change',()=>{ reserve.disabled=!times.querySelector('input:checked'); });
form.addEventListener('submit',e=>{
 e.preventDefault();
 const selected=times.querySelector('input:checked');
 if(!selected || current) return;
 const result=engine.reserve(restaurant,{ date:date.value, time:selected.value, party:Number(party.value) },crypto.randomUUID());
 if(!result.ok){ announce('No se pudo reservar en la prueba. Escoge otra hora.',true); render(); return; }
 current=result.value.reservation;
 const label=date.options[date.selectedIndex].text;
 announce('Reserva simulada confirmada: ' + label + ', ' + timeText(current.time) + ' para ' + current.party + (current.party === 1?' persona.':' personas.'));
 date.disabled=true; party.disabled=true; render(); cancel.hidden=false; cancel.focus();
});
cancel.addEventListener('click',()=>{
 if(!current) return;
 engine.cancel(restaurant,current.id); current=null;
 date.disabled=false; party.disabled=false; cancel.hidden=true;
 render(); announce('Reserva de prueba cancelada.'); date.focus();
});
render();
`;

export function renderWidget(restaurant: Restaurant, nonce: string, now: number) {
  const brand = demoRestaurants[restaurant];
  const other = restaurant === 'patio-borincano' ? 'brisa-del-muelle' : 'patio-borincano';
  const dateOptions = sandboxDays(now).map(date => `<option value="${date}">${escapeHtml(dateLabel(date))}</option>`).join('');
  const countOptions = Array.from({ length: 8 }, (_, i) => i + 1).map(number => `<option${number === 2 ? ' selected' : ''} value="${number}">${number} ${number === 1 ? 'persona' : 'personas'}</option>`).join('');
  return `<!doctype html><html lang="es-PR" style="--brand:${brand.primary};--wash:${brand.wash};--accent:${brand.accent}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Reservas de prueba · ${escapeHtml(brand.name)}</title><style>${CSS}</style></head><body>
  <main><div class="demo"><b>Prueba · Datos simulados</b><a href="/prueba-reservas/${other}">Ver otra marca de ejemplo ›</a></div>
  <section class="surface">
   <header><div class="brand"><span class="logo" aria-hidden="true">${brand.monogram}</span><div><p class="kicker">${escapeHtml(brand.tag)}</p><h1>${escapeHtml(brand.name)}</h1><p class="place">${escapeHtml(brand.location)}</p></div></div></header>
   <form data-restaurant="${restaurant}" action="" method="get">
    <div class="fields"><label>Día<select id="date">${dateOptions}</select></label><label>Personas<select id="party">${countOptions}</select></label></div>
    <fieldset><legend>Hora para reservar</legend><div class="times"></div></fieldset>
    <button id="reserve" type="submit" disabled>Reservar mesa de prueba</button>
    <button id="cancel" type="button" class="secondary" hidden>Cancelar reserva de prueba</button>
    <p id="status" role="status" aria-live="polite"></p>
   </form>
   <p class="note">Esta vista no envía pedidos ni reservas al negocio. No pide datos personales, no cobra y no guarda registros fuera de esta página.</p>
  </section></main><script type="module" nonce="${escapeHtml(nonce)}">${SCRIPT}</script></body></html>`;
}
