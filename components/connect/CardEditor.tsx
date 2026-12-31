'use client';
import { useEffect, useRef, useState } from 'react';
import { flushSync, useFormStatus } from 'react-dom';
import { PHOTO_MAX, palette } from '@/lib/connect-brand';
import { cleanLink, formatPhone } from '@/lib/connect-card';
import { GALLERY_SLOTS, MAX_LINKS, network, youtubeId, type ProfileData, type ProfileLink } from '@/lib/connect-profile';
import { shrink } from '@/lib/shrink-image';
import { presets } from '@/lib/card-presets';
import CardView, { type CardData } from './CardView';
import css from './editor.module.css';
import CardFinish from './CardFinish';

// Partes del editor, en el orden en que se llenan. Se ve una a la vez.
const parts = [['editar-datos', 'Perfil', 'violet'], ['editar-contacto', 'Contacto', 'blue'], ['marca-fotos', 'Fotos', 'ink'], ['editar-enlaces', 'Enlaces', 'teal'], ['editar-galeria', 'Galería', 'amber'], ['editar-formulario', 'Formulario', 'rose'], ['editar-estilo', 'Estilo', 'iris'], ['editar-wallet', 'Wallet', 'navy']] as const;
type Part = (typeof parts)[number][0];
type Fields = { name: string; slug: string; job_title: string; department: string; work_email: string; work_phone: string; work_whatsapp: string };
type Props = { action: (f: FormData) => void | Promise<void>; listingId: string; id: string | null; live: boolean; canPublish: boolean; address: string; photoUrl: string | null; fields: Fields; card: CardData };
const slugify = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
// Acepta "instagram.com/minegocio" y le pone el https://.
const fullLink = (v: string) => { const t = v.trim(); return !t ? '' : /^[a-z][a-z\d+.-]*:/i.test(t) ? t.replace(/^http:/i, 'https:') : 'https://' + t; };
const kind = (href: string) => youtubeId(href) ? 'Video de YouTube' : network(href);

function Buttons({ live, canPublish, ready }: { live: boolean; canPublish: boolean; ready: boolean }) {
  const { pending } = useFormStatus();
  return <div className={css.actions}>
    {live || !canPublish ? <button type="submit" className="cta" disabled={pending || !ready}>{pending ? 'Guardando…' : live ? 'Guardar cambios' : 'Guardar borrador'}</button>
      : <><button type="submit" name="publish" value="yes" className="cta" disabled={pending || !ready}>{pending ? 'Guardando…' : 'Guardar y publicar'}</button><button type="submit" className={css.plain} disabled={pending || !ready}>Guardar borrador</button></>}
  </div>;
}
export default function CardEditor({ action, listingId, id, live, canPublish, address, photoUrl, fields, card }: Props) {
  const [f, setF] = useState(fields), [p, setP] = useState<ProfileData>(card.profile), [pics, setPics] = useState({ avatar: card.avatar, cover: card.cover });
  const [note, setNote] = useState(''), [view, setView] = useState<'edit' | 'see'>('edit'), [autoSlug, setAutoSlug] = useState(!fields.slug), [dirty, setDirty] = useState(false);
  const [part, setPart] = useState<Part>('editar-datos'), nav = useRef<HTMLElement>(null);
  const partAt = parts.findIndex(([id]) => id === part);
  useEffect(() => {
    const open = () => { const hit = parts.find(([id]) => id === location.hash.slice(1)); if (hit) setPart(hit[0]); };
    open();
    addEventListener('hashchange', open);
    return () => removeEventListener('hashchange', open);
  }, []);
  const goPart = (id: Part) => { setPart(id); nav.current?.scrollIntoView({ block: 'nearest' }); };
  // Si falta algo en una parte escondida, la abre para que el navegador pueda señalar el campo.
  const showInvalid = (e: React.FormEvent<HTMLFormElement>) => {
    const id = (e.target as HTMLElement).closest('section')?.id, hit = parts.find(([p]) => p === id);
    if (hit && hit[0] !== part) flushSync(() => { setView('edit'); setPart(hit[0]); });
  };
  const files = useRef<{ avatar?: Blob; cover?: Blob }>({}), next = useRef(0);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, [dirty]);
  const set = (k: keyof Fields, v: string) => { setDirty(true); setF(o => ({ ...o, [k]: v, ...(k === 'name' && autoSlug ? { slug: slugify(v) } : {}) })); };
  const put = (v: Partial<ProfileData>) => { setDirty(true); setP(o => ({ ...o, ...v })); };
  const link = (at: number, v: Partial<ProfileLink>) => put({ links: p.links.map((l, i) => i === at ? { ...l, ...v } : l) });
  const move = (at: number, by: number) => { const links = [...p.links]; [links[at], links[at + by]] = [links[at + by], links[at]]; put({ links }); };
  const applyPreset=(index:number)=>{
    if(!presets[index] || p.links.length>MAX_LINKS-2)return;
    const [,first,second,buttonColor]=presets[index];
    const links=[...p.links];
    for(const label of [first,second]){
      if(links.some(x=>x.label===label))continue;
      let id='';
      do id='n'+next.current++;while(links.some(x=>x.id===id));
      links.push({id,label,href:'',on:true,featured:false});
    }
    put({links,buttonColor:p.buttonColor||buttonColor});
  };
  const add = () => { let nid = ''; do nid = 'n' + next.current++; while (p.links.some(l => l.id === nid)); put({ links: [...p.links, { id: nid, label: '', href: '', featured: false, on: true }] }); };
  async function choose(k: 'avatar' | 'cover', input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const { canvas, blob } = await shrink(file, k === 'avatar' ? 640 : 1200, PHOTO_MAX, 'image/jpeg');
      files.current[k] = blob; setDirty(true); setNote('');
      setPics(o => ({ ...o, [k]: canvas.toDataURL('image/jpeg', .85) }));
    } catch { setNote('No pudimos abrir esa imagen. Usa PNG o JPG.'); }
  }
  const drop = (k: 'avatar' | 'cover') => { delete files.current[k]; setDirty(true); setPics(o => ({ ...o, [k]: null })); };
  const phoneBad = (v: string) => Boolean(v.trim() && !formatPhone(v));
  const badLinks = p.links.filter(l => (l.label || l.href) && !(l.label.trim() && cleanLink(fullLink(l.href))));
  const ready = Boolean(f.name.trim() && f.slug) && !badLinks.length && !phoneBad(f.work_phone) && !phoneBad(f.work_whatsapp);
  const missing: [Part, string] | null = !f.name.trim() ? ['editar-datos', 'Escribe tu nombre'] : !f.slug ? ['editar-contacto', 'Escribe la dirección de tu tarjeta'] : phoneBad(f.work_phone) || phoneBad(f.work_whatsapp) ? ['editar-contacto', 'Revisa los teléfonos'] : badLinks.length ? ['editar-enlaces', 'Revisa los enlaces'] : null;
  const clean = { ...p, links: p.links.filter(l => l.label.trim() && cleanLink(fullLink(l.href))).map(l => ({ ...l, label: l.label.trim(), href: fullLink(l.href) })) };
  const [gallery, setGallery] = useState<(string | null)[]>(() => Array.from({length:GALLERY_SLOTS},(_,i)=>card.gallery?.[i]??null));
  const galleryFiles = useRef<Record<number, Blob>>({});
  async function chooseGallery(index:number, input:HTMLInputElement) {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const { canvas, blob } = await shrink(file, 1200, 450_000, 'image/jpeg');
      galleryFiles.current[index] = blob;
      setGallery(list => list.map((v,i)=>i===index?canvas.toDataURL('image/jpeg',.85):v));
      setDirty(true);
      setNote('');
    } catch { setNote('No pudimos preparar esa foto. Usa PNG o JPG.'); }
    finally { input.value = ''; }
  }
  function submit(data: FormData) {
    data.set('profile', JSON.stringify({ ...clean, gallery: [] }));
    gallery.forEach((url,i)=>{
      const blob = galleryFiles.current[i];
      if(blob) data.set('gallery'+i,blob,'galeria-'+i+'.jpg');
      else if(!url) data.set('gallery'+i+'_off','yes');
    });
    for (const k of ['avatar', 'cover'] as const) { const b = files.current[k]; if (b) data.set(k, b, k + '.jpg'); else if (!pics[k]) data.set(k + '_off', 'yes'); }
    setDirty(false);
    return action(data);
  }
  const preview: CardData = { ...card, ...pics, name: f.name.trim() || 'Tu nombre', role: f.job_title.trim() || f.department.trim() || null, phone: formatPhone(f.work_phone || ' '), whatsapp: formatPhone(f.work_whatsapp || ' '), email: f.work_email.trim() || null, profile: clean, gallery };
  const look = palette(card.color);
  const input = (k: keyof Fields, label: string, type: string, max: number, extra: React.InputHTMLAttributes<HTMLInputElement> = {}, bad = '') => <label className={css.field}>{label}<input name={k} type={type} maxLength={max} value={f[k]} onChange={e => set(k, e.target.value)} aria-invalid={Boolean(bad)} {...extra} />{bad && <small className={css.bad}>{bad}</small>}</label>;
  const picture = (k: 'avatar' | 'cover', label: string) => <div className={css.pic}><div className={k === 'avatar' ? css.round : css.wide}>{pics[k] && <img src={pics[k]!} alt="" />}</div><div><b>{label}</b><div className={css.row}><label className={css.file}>{pics[k] ? 'Cambiar' : 'Subir'}<input type="file" aria-label={label} accept="image/png,image/jpeg,image/webp" onChange={e => choose(k, e.currentTarget)} /></label>{pics[k] && <button type="button" className={css.plain} onClick={() => drop(k)}>Quitar</button>}</div></div></div>;
  const pick = <K extends 'shape' | 'background'>(k: K, label: string, all: [ProfileData[K], string][]) => <fieldset className={css.set}><legend>{label}</legend><div className={css.row}>{all.map(([v, t]) => <label key={v} className={css.chip}><input type="radio" name={'_' + k} checked={p[k] === v} onChange={() => put({ [k]: v })} />{t}</label>)}</div></fieldset>;
  return <form action={submit} className={css.wrap} data-view={view} onInvalidCapture={showInvalid}>
    <input type="hidden" name="listing_id" value={listingId} />{id && <input type="hidden" name="id" value={id} />}<input type="hidden" name="photo_url" value={photoUrl ?? ''} />
    <div className={css.tabs} role="group" aria-label="Vista"><button type="button" aria-pressed={view === 'edit'} onClick={() => setView('edit')}>Editar</button><button type="button" aria-pressed={view === 'see'} onClick={() => setView('see')}>Ver tarjeta</button></div>
    <div className={css.controls}>
      <nav ref={nav} className={css.shortcuts} aria-label="Partes de tu tarjeta">
        <p>Parte {partAt + 1} de {parts.length}: {parts[partAt][1]}</p>
        <div>{parts.map(([id, label, tone]) => <button key={id} type="button" data-tone={tone} aria-current={id === part ? 'step' : undefined} onClick={() => goPart(id)}>{label}</button>)}</div>
      </nav>
      <section id="marca-fotos" hidden={part !== 'marca-fotos'} tabIndex={-1} data-tone="ink" aria-labelledby="marca-fotos-titulo"><h3 id="marca-fotos-titulo">Foto de perfil y portada</h3><p className={css.hint}>Estos cambios solo aplican a esta tarjeta.</p>{picture('cover', 'Foto de portada')}{picture('avatar', 'Foto de perfil')}{note && <p role="alert" className={css.bad}>{note}</p>}</section>
      <section id="editar-datos" hidden={part !== 'editar-datos'} tabIndex={-1} data-tone="violet" aria-labelledby="editar-datos-titulo"><h3 id="editar-datos-titulo">Tus datos</h3>
        {input('name', 'Nombre', 'text', 100, { required: true, autoComplete: 'off' })}
        <div className={css.two}>{input('job_title', 'Puesto', 'text', 100)}{input('department', 'Departamento (opcional)', 'text', 100)}</div>
        <label className={css.field}>Descripción corta<textarea rows={2} maxLength={200} value={p.bio} onChange={e => put({ bio: e.target.value })} /><small>{p.bio.length}/200</small></label>
      </section>
      <section id="editar-contacto" hidden={part !== 'editar-contacto'} tabIndex={-1} data-tone="blue" aria-labelledby="editar-contacto-titulo"><h3 id="editar-contacto-titulo">Datos de contacto</h3>
        <div className={css.two}>{input('work_phone', 'Teléfono', 'tel', 40, { placeholder: '787-555-0102' }, phoneBad(f.work_phone) ? 'Escribe los 10 números.' : '')}{input('work_whatsapp', 'WhatsApp', 'tel', 40, { placeholder: '787-555-0102' }, phoneBad(f.work_whatsapp) ? 'Escribe los 10 números.' : '')}</div>
        {input('work_email', 'Email', 'email', 254)}
        <label className={css.field}>Dirección de tu tarjeta<input name="slug" value={f.slug} maxLength={60} required pattern="[a-z0-9]+(-[a-z0-9]+)*" onChange={e => { setAutoSlug(false); set('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-')); }} /><small>{address}{f.slug || 'tu-nombre'}{live && f.slug !== fields.slug ? '. Si la cambias, el enlace anterior deja de funcionar. El código QR sigue igual.' : ''}</small></label></section>
      <section id="editar-formulario" hidden={part !== 'editar-formulario'} tabIndex={-1} data-tone="rose" aria-labelledby="editar-formulario-titulo"><h3 id="editar-formulario-titulo">Formulario de contacto</h3>
        <p className={css.hint}>Quien abra esta tarjeta puede compartir su teléfono o correo contigo sin iniciar sesión. Los mensajes llegan a Connect, no a otras cuentas.</p>
        <label className={css.check}><input type="checkbox" checked={p.capture===true} onChange={e=>put({capture:e.target.checked})}/>Mostrar formulario en esta tarjeta</label>
      </section>
      <section id="editar-galeria" hidden={part !== 'editar-galeria'} tabIndex={-1} data-tone="amber" aria-labelledby="editar-galeria-titulo"><h3 id="editar-galeria-titulo">Galería de fotos y video</h3>
        <p className={css.hint}>Añade hasta cuatro fotos. Para mostrar un video, pega el enlace de YouTube en «Enlaces».</p>
        {gallery.map((image,i)=><div className={css.pic} key={i}>
          <div className={css.wide}>{image&&<img src={image} alt={'Vista previa '+(i+1)} />}</div>
          <div><b>Foto {i+1}</b><div className={css.row}>
            <label className={css.file}>{image?'Cambiar':'Subir'}<input type="file" aria-label={'Foto de galería '+(i+1)} accept="image/png,image/jpeg,image/webp" onChange={e=>void chooseGallery(i,e.currentTarget)} /></label>
            {image&&<button type="button" className={css.plain} onClick={()=>{delete galleryFiles.current[i];setGallery(list=>list.map((v,j)=>j===i?null:v));setDirty(true);}}>Quitar</button>}
          </div></div>
        </div>)}
        {note && <p role="alert" className={css.bad}>{note}</p>}
      </section>
      <section id="editar-enlaces" hidden={part !== 'editar-enlaces'} tabIndex={-1} data-tone="teal" aria-labelledby="editar-enlaces-titulo"><h3 id="editar-enlaces-titulo">Enlaces</h3><p className={css.hint}>Pega el enlace de tu menú, tu página, tus redes o un video. Las redes salen junto a los botones de contacto y los videos de YouTube se ven dentro de la tarjeta.</p>
        {p.links.length<=MAX_LINKS-2&&<label className={css.field}>Añadir enlaces por profesión
          <select value="" onChange={e=>{if(e.target.value)applyPreset(Number(e.target.value))}}>
            <option value="">Elegir plantilla</option>{presets.map(([label],i)=><option key={label} value={i}>{label}</option>)}
          </select>
          <span className={css.hint}>Se añaden dos títulos y un color si aún no elegiste uno. Completa las direcciones o elimina los enlaces que no necesites.</span>
        </label>}
        <ol className={css.links}>{p.links.map((l, i) => { const what = kind(fullLink(l.href)), bad = badLinks.includes(l); return <li key={l.id} data-off={!l.on || undefined}>
          <div className={css.two}><label className={css.field}>Texto<input value={l.label} maxLength={60} placeholder="Ver menú" onChange={e => link(i, { label: e.target.value })} /></label>
            <label className={css.field}>Enlace<input value={l.href} maxLength={1024} inputMode="url" autoCapitalize="none" placeholder="minegocio.com/menu" aria-invalid={bad} onChange={e => { const href = e.target.value, w = kind(fullLink(href)); link(i, { href, ...(!l.label && w ? { label: w } : {}) }); }} /></label></div>
          {bad && <small className={css.bad}>{l.label.trim() ? 'Revisa el enlace.' : 'Escribe el texto del botón.'}</small>}{what && <small>{what}</small>}
          <div className={css.row}><label className={css.check}><input type="checkbox" checked={l.on} onChange={e => link(i, { on: e.target.checked })} />Mostrar</label>{!what && <label className={css.check}><input type="checkbox" checked={l.featured} onChange={e => link(i, { featured: e.target.checked })} />Destacar</label>}
            <span className={css.tools}><button type="button" disabled={!i} onClick={() => move(i, -1)} aria-label={'Subir ' + (l.label || 'enlace')}>↑</button><button type="button" disabled={i === p.links.length - 1} onClick={() => move(i, 1)} aria-label={'Bajar ' + (l.label || 'enlace')}>↓</button><button type="button" onClick={() => put({ links: p.links.filter((_, j) => j !== i) })} aria-label={'Borrar ' + (l.label || 'enlace')}>✕</button></span></div></li>; })}</ol>
        {p.links.length < MAX_LINKS && <button type="button" className={css.add} onClick={add}>Añadir enlace</button>}</section>
      <section id="editar-estilo" hidden={part !== 'editar-estilo'} tabIndex={-1} data-tone="iris" aria-labelledby="editar-estilo-titulo"><h3 id="editar-estilo-titulo">Estilo</h3>
        <label>Color de los botones principales
          <input type="color" style={{width: '100%', height: 48, padding: 3, cursor: 'pointer'}} value={p.buttonColor || card.color} onChange={e => put({ buttonColor: e.target.value })} />
        </label>
        <button type="button" className={css.plain} onClick={() => put({ buttonColor: undefined })}>Usar el color de la marca</button>
        <div><strong>Acabado de la tarjeta</strong>
          <CardFinish hologram={p.hologram} onChange={hologram => put({ hologram })} />
          {p.hologram
            ? <small>Inclina el celular o desliza el dedo sobre la portada para ver cómo cambia el reflejo. Pruébalo en «Ver tarjeta».</small>
            : <label className={css.check}><input type="checkbox" checked={p.shine} onChange={e => put({ shine: e.target.checked })} />Efecto de brillo</label>}
        </div>
        {pick('shape', 'Botones', [['round', 'Suaves'], ['pill', 'Redondos'], ['square', 'Rectos']])}{pick('background', 'Fondo', [['light', 'Blanco'], ['dark', 'Oscuro'], ['color', 'Color de tu marca']])}</section>
      <section id="editar-wallet" hidden={part !== 'editar-wallet'} tabIndex={-1} data-tone="navy" aria-labelledby="editar-wallet-titulo"><h3 id="editar-wallet-titulo">En Apple Wallet</h3><div className={css.pass} style={{ background: look.bg, color: look.fg }} aria-hidden="true"><div>{p.wallet.logo && card.logo && <img src={card.logo} alt="" />}<b>{card.company}</b></div><p><span>{preview.name}<small>{preview.role}</small></span>{p.wallet.face && pics.avatar ? <img src={pics.avatar} alt="" /> : p.wallet.logo && card.logo && <img className={css.big} src={card.logo} alt="" />}</p></div>
        <label className={css.check}><input type="checkbox" checked={p.wallet.face} onChange={e => put({ wallet: { ...p.wallet, face: e.target.checked } })} />Mostrar mi foto</label>
        {card.logo && <label className={css.check}><input type="checkbox" checked={p.wallet.logo} onChange={e => put({ wallet: { ...p.wallet, logo: e.target.checked } })} />Mostrar el logo</label>}
        <p className={css.hint}>{p.wallet.face && !pics.avatar ? 'Sube tu foto de perfil en «Fotos» para que salga aquí. ' : ''}{card.logo ? 'El logo se cambia en el paso «Marca». ' : ''}Quien ya guardó la tarjeta tiene que añadirla otra vez para ver el cambio.</p></section>
      <div className={css.partNav}>
        {partAt > 0 && <button type="button" onClick={() => goPart(parts[partAt - 1][0])}>Anterior</button>}
        {partAt < parts.length - 1 && <button type="button" onClick={() => goPart(parts[partAt + 1][0])}>Siguiente: {parts[partAt + 1][1]}</button>}
      </div>
      {missing && <p className={css.hint}>Para guardar: <button type="button" className={css.plain} onClick={() => goPart(missing[0])}>{missing[1]}</button></p>}
      <Buttons live={live} canPublish={canPublish} ready={ready} />
    </div>
    <div className={css.preview}><CardView card={preview} demo /></div>
  </form>;
}
