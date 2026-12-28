'use client';

import Link from 'next/link';
import { useRef, useState, type KeyboardEvent } from 'react';
import { useFormStatus } from 'react-dom';
import { createListing } from '@/app/actions';
import { createClient } from '@/lib/supabase/client';
import { AreaIcon, BusinessFormHint, type Area } from './BusinessFormArea';
import styles from './business-form-mobile.module.css';
import { RENTAL_GROUPS, RENTAL_TYPES, getRentalType } from '@/lib/rental-types';
import { AREAS, suggestAreas } from '@/lib/business-areas';

type Up = { id: string; name: string; kind: 'img' | 'video'; preview: string; url?: string; error?: string; progress: number };

const MAX_FOTOS = 12;
const MAX_VIDEOS = 4;
const MB = 1024 * 1024;

function Submit({ busy }: { busy: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="cta grad" disabled={pending || busy} style={{ flex: 1 }}>
      {busy ? 'Subiendo archivos…' : pending ? 'Publicando…' : 'Publicar mi negocio'}
    </button>
  );
}

/** Tipos de publicación. Los de negocio siguen en este formulario; evento, Market, empleo y oferta van a su propio formulario. */
const TYPES = [
  { key: 'local', icon: '🏪', name: 'Negocio local', desc: 'Restaurante, tienda, barbería, gimnasio, bar…', cats: ['restaurantes', 'compras', 'vida-nocturna', 'barberias', 'belleza', 'gimnasios', 'supermercados', 'farmacias', 'dealers'] },
  { key: 'servicio', icon: '🛠️', name: 'Servicio', desc: 'Electricista, plomero, abogado, clases, DJ…', section: 'servicios' },
  { key: 'alquiler', icon: '🏠', name: 'Alquiler o estadía', desc: 'Can-Am, motoras, kayaks, carros, gazebos, casas, equipos', cats: ['alquileres', 'botes'] },
  { key: 'lugar', icon: '🌴', name: 'Atracción o lugar', desc: 'Tours, playas, museos, para la familia', cats: ['atracciones', 'playas', 'museos', 'familia'] },
  { key: 'evento', icon: '🎟️', name: 'Evento', desc: 'Fiesta, concierto o actividad con boletos QR', href: '/panel/evento' },
  { key: 'market', icon: '🛍️', name: 'Producto en Market', desc: 'Vende algo: carro, casa, artículo', href: '/vender/nuevo' },
  { key: 'empleo', icon: '💼', name: 'Empleo', desc: 'Publica una plaza de trabajo', href: '/vender/nuevo?cat=empleos' },
  { key: 'oferta', icon: '🏷️', name: 'Oferta o cupón', desc: 'Para un negocio que ya está en Pichea', href: '/panel/ofertas' },
] as { key: string; icon: string; name: string; desc: string; cats?: string[]; section?: string; href?: string }[];

const STEPS = ['Tipo', 'Datos', 'Ubicación', 'Contacto', 'Fotos', 'Redes', 'Herramientas', 'Revisar'];

const STEP_HINTS: { area: Area; title: string; text: string }[] = [
  { area: 'tipo', title: 'Empieza por lo que ofreces', text: 'Un negocio, servicio o alquiler sigue aquí. Si escoges un evento, un producto o una oferta, te llevamos a su formulario.' },
  { area: 'datos', title: 'Que te encuentren por tu nombre', text: 'Usa el nombre que reconocen tus clientes y escoge la categoría más parecida a lo que ofreces.' },
  { area: 'ubicacion', title: 'Marca el punto correcto', text: 'Usa tu ubicación solo si estás en el negocio. Si vas a casa del cliente, puedes dejar la dirección en blanco.' },
  { area: 'contacto', title: 'Pon el número que sí contestas', text: 'Con un teléfono o un WhatsApp basta. Si son números distintos, puedes poner los dos.' },
  { area: 'media', title: 'Escoge una foto que te represente', text: 'Una foto clara del local o de lo que ofreces funciona como portada. Puedes añadir las demás luego.' },
  { area: 'redes', title: 'Comparte tus perfiles oficiales', text: 'Un enlace directo a tu ficha de Google ayuda a evitar confusiones con negocios de nombre parecido.' },
  { area: 'amenidades', title: '¿Qué quieres hacer en Pichea?', text: 'Marca las herramientas que vas a usar. Tu panel muestra solo esas, y las cambias cuando quieras.' },
  { area: 'revisar', title: 'Una última mirada', text: 'Confirma el pueblo, la categoría y el número de contacto. Usa Atrás si necesitas corregir algo.' },
];

export default function ListingForm({
  categories,
  initialCategory,
  initialRental,
  userId,
}: {
  categories: { slug: string; label: string; section?: string }[];
  initialCategory?: string;
  initialRental?: string;
  userId: string;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const firstType = initialCategory ? TYPES.find((t) => t.cats?.includes(initialCategory) || (t.section && categories.find((c) => c.slug === initialCategory)?.section === t.section))?.key : undefined;
  const [step, setStep] = useState(firstType ? 1 : 0);
  const [tipo, setTipo] = useState(firstType || '');
  const [cat, setCat] = useState(initialCategory || '');
  const [rental, setRental] = useState(initialRental || '');
  const [allCats, setAllCats] = useState(false);
  const [err, setErr] = useState('');
  const [summary, setSummary] = useState<Record<string, string>>({});
  const [areas, setAreas] = useState<string[] | null>(null);
  const t = TYPES.find((x) => x.key === tipo);
  const shown = allCats || !t ? categories : categories.filter((c) => (t.cats ? t.cats.includes(c.slug) : c.section === t.section));
  const val = (k: string) => String(new FormData(formRef.current || undefined).get(k) || '').trim();
  function go(n: number) {
    setErr('');
    if (n > step) {
      if (step === 0 && !tipo) return setErr('Escoge qué vas a publicar.');
      if (step === 1 && (!val('nombre') || !cat)) return setErr('Escribe el nombre y escoge la categoría.');
      if (step === 2 && !val('pueblo')) return setErr('Escribe el pueblo.');
      if (step === 3 && !val('telefono') && !val('whatsapp')) return setErr('Pon un teléfono o WhatsApp para que te contacten.');
    }
    // Al llegar a Herramientas, sugerimos según la categoría (solo la primera vez).
    if (n === 6 && areas === null) {
      const c = categories.find((x) => x.slug === cat);
      setAreas(suggestAreas({ category: cat, type: c?.label, name: val('nombre'), bookable: new FormData(formRef.current || undefined).get('reservas') === 'on' }));
    }
    if (n === STEPS.length - 1) {
      const f = new FormData(formRef.current || undefined);
      const o: Record<string, string> = {};
      f.forEach((v, k) => {
        if (typeof v === 'string' && v.trim() && !o[k]) o[k] = v.trim();
      });
      setSummary(o);
    }
    setStep(n);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  // Enter en un campo pasa al siguiente paso, no publica antes de tiempo.
  function onKey(e: KeyboardEvent<HTMLFormElement>) {
    if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT' && step < STEPS.length - 1) {
      e.preventDefault();
      go(step + 1);
    }
  }
  const [main, setMain] = useState<Up | null>(null);
  const [fotos, setFotos] = useState<Up[]>([]);
  const [videos, setVideos] = useState<Up[]>([]);
  const [gps, setGps] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsMsg, setGpsMsg] = useState('');
  const mainRef = useRef<HTMLInputElement>(null);
  const fotosRef = useRef<HTMLInputElement>(null);
  const vidRef = useRef<HTMLInputElement>(null);

  const all = [main, ...fotos, ...videos].filter(Boolean) as Up[];
  const busy = all.some((u) => !u.url && !u.error);

  async function subir(file: File, kind: 'img' | 'video', set: (fn: (u: Up) => Up) => void) {
    const sb = createClient();
    if (!sb) return set((u) => ({ ...u, error: 'Sin conexión con el servidor' }));
    const ext = (file.name.split('.').pop() || (kind === 'img' ? 'jpg' : 'mp4')).toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin';
    const path = `${userId}/nuevo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}.${ext}`;
    // Progreso aproximado mientras sube (Storage no da avance real en el navegador).
    const t = setInterval(() => set((u) => ({ ...u, progress: Math.min(90, u.progress + (kind === 'video' ? 3 : 12)) })), 400);
    const { error } = await sb.storage.from('listing-photos').upload(path, file, { contentType: file.type, upsert: false });
    clearInterval(t);
    if (error) return set((u) => ({ ...u, error: 'No se pudo subir', progress: 0 }));
    const url = sb.storage.from('listing-photos').getPublicUrl(path).data.publicUrl;
    set((u) => ({ ...u, url, progress: 100 }));
  }

  function nuevo(file: File, kind: 'img' | 'video'): Up | string {
    if (kind === 'img' && (!file.type.startsWith('image/') || file.size > 8 * MB)) return `${file.name}: la foto debe ser una imagen de menos de 8 MB.`;
    if (kind === 'video' && (!file.type.startsWith('video/') || file.size > 50 * MB)) return `${file.name}: el video debe ser de menos de 50 MB.`;
    return { id: Math.random().toString(36).slice(2), name: file.name, kind, preview: URL.createObjectURL(file), progress: 4 };
  }

  const [avisos, setAvisos] = useState<string[]>([]);

  function onMain(files: FileList | null) {
    const f = files?.[0];
    if (!f) return;
    const u = nuevo(f, 'img');
    if (typeof u === 'string') return setAvisos([u]);
    setAvisos([]);
    setMain(u);
    subir(f, 'img', (fn) => setMain((m) => (m && m.id === u.id ? fn(m) : m)));
  }

  function onMany(files: FileList | null, kind: 'img' | 'video') {
    if (!files) return;
    const [lista, setLista, max] = kind === 'img' ? [fotos, setFotos, MAX_FOTOS] : [videos, setVideos, MAX_VIDEOS];
    const msgs: string[] = [];
    const add: [Up, File][] = [];
    for (const f of Array.from(files).slice(0, Math.max(0, max - lista.length))) {
      const u = nuevo(f, kind);
      if (typeof u === 'string') msgs.push(u);
      else add.push([u, f]);
    }
    if (files.length > max - lista.length) msgs.push(`Máximo ${max} ${kind === 'img' ? 'fotos' : 'videos'}.`);
    setAvisos(msgs);
    setLista((l) => [...l, ...add.map(([u]) => u)]);
    for (const [u, f] of add) subir(f, kind, (fn) => setLista((l) => l.map((x) => (x.id === u.id ? fn(x) : x))));
  }

  function ubicar() {
    if (!navigator.geolocation) return setGpsMsg('Tu teléfono no comparte la ubicación.');
    setGpsMsg('Buscando…');
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const { latitude: lat, longitude: lng } = p.coords;
        if (lat < 17.8 || lat > 18.6 || lng < -67.4 || lng > -65.2) return setGpsMsg('Esa ubicación no está en Puerto Rico.');
        setGps({ lat, lng });
        setGpsMsg('');
      },
      () => setGpsMsg('No se pudo leer la ubicación. Revisa el permiso.'),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  const Thumb = ({ u, onRemove }: { u: Up; onRemove: () => void }) => (
    <div className={`up-thumb${u.error ? ' err' : ''}`}>
      {u.kind === 'img' ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={u.preview} alt="" />
      ) : (
        <video src={u.preview} muted playsInline preload="metadata" />
      )}
      {!u.url && !u.error && (
        <span className="up-bar">
          <i style={{ width: `${u.progress}%` }} />
        </span>
      )}
      {u.error && <span className="up-err">{u.error}</span>}
      {u.url && <span className="up-ok">✓</span>}
      <button type="button" onClick={onRemove} aria-label="Quitar">
        ×
      </button>
    </div>
  );

  const hint = STEP_HINTS[step];
  const catLabel = categories.find((c) => c.slug === cat)?.label || '';
  const Row = ({ k, v }: { k: string; v?: string }) => (v ? <div className="wz-row"><span>{k}</span><b>{v}</b></div> : null);

  return (
    <form ref={formRef} className={`form lform wz ${styles.mobileForm}`} action={createListing} onKeyDown={onKey}>
      <div className={`wz-head ${styles.wizHead}`}>
        <div className="wz-count">
          Paso {step + 1} de {STEPS.length} · <b>{STEPS[step]}</b>
        </div>
        <div className="wz-bar" aria-hidden="true">
          {STEPS.map((s, i) => (
            <i key={s} className={i <= step ? 'on' : ''} />
          ))}
        </div>
      </div>
      {hint && <BusinessFormHint area={hint.area} title={hint.title}>{hint.text}</BusinessFormHint>}
      <input type="hidden" name="categoria" value={cat} />
      <input type="hidden" name="tipo" value={tipo} />
      {cat === 'alquileres' && rental && <input type="hidden" name="subtipo" value={rental} />}

      {/* Paso 1: qué publica */}
      <fieldset className={`lstep ${styles.step}`} data-form-area="tipo" hidden={step !== 0}>
        <legend><AreaIcon area="tipo" />¿Qué quieres publicar?</legend>
        <div className="wz-types">
          {TYPES.map((x) =>
            x.href ? (
              <Link key={x.key} href={x.href} className="wz-type">
                <span className="ic">{x.icon}</span>
                <b>{x.name}</b>
                <small>{x.desc}</small>
                <span className="go">Abrir →</span>
              </Link>
            ) : (
              <button
                type="button"
                key={x.key}
                className={`wz-type${tipo === x.key ? ' on' : ''}`}
                aria-pressed={tipo === x.key}
                onClick={() => {
                  setTipo(x.key);
                  setAllCats(false);
                  const list = categories.filter((c) => (x.cats ? x.cats.includes(c.slug) : c.section === x.section));
                  if (!list.some((c) => c.slug === cat)) setCat(list[0]?.slug || '');
                  setErr('');
                  setStep(1);
                }}
              >
                <span className="ic">{x.icon}</span>
                <b>{x.name}</b>
                <small>{x.desc}</small>
              </button>
            ),
          )}
        </div>
      </fieldset>

      {/* Paso 2: datos */}
      <fieldset className={`lstep ${styles.step}`} data-form-area="datos" hidden={step !== 1}>
        <legend><AreaIcon area="datos" />Cuéntanos de tu {t?.key === 'servicio' ? 'servicio' : t?.key === 'alquiler' ? 'alquiler' : t?.key === 'lugar' ? 'lugar' : 'negocio'}</legend>
        <div className="field">
          <label htmlFor="nombre">Nombre *</label>
          <input id="nombre" name="nombre" maxLength={120} placeholder={t?.key === 'servicio' ? 'Ej. Rivera Electric' : 'Ej. El Mofongo Sabroso'} />
        </div>
        <div className="field">
          <label>Categoría *</label>
          <div className="wz-cats">
            {shown.map((c) => (
              <button type="button" key={c.slug} className={`wz-chip${cat === c.slug ? ' on' : ''}`} aria-pressed={cat === c.slug} onClick={() => setCat(c.slug)}>
                {c.label}
              </button>
            ))}
          </div>
          {!allCats && (
            <button type="button" className="wz-link" onClick={() => setAllCats(true)}>
              Ver todas las categorías
            </button>
          )}
        </div>
        {cat === 'alquileres' && (
          <div className="field">
            <label htmlFor="alquila">¿Qué alquilas?</label>
            <select id="alquila" value={rental} onChange={(e) => setRental(e.target.value)}>
              <option value="">Otro o varios tipos</option>
              {RENTAL_GROUPS.map((g) => (
                <optgroup key={g.key} label={g.es}>
                  {RENTAL_TYPES.filter((r) => r.group === g.key).map((r) => (
                    <option key={r.slug} value={r.slug}>{r.label}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        )}
        <div className="field">
          <label htmlFor="detalles">Sobre tu {t?.key === 'servicio' ? 'servicio' : 'negocio'}</label>
          <textarea id="detalles" name="detalles" rows={4} placeholder="Qué ofreces, qué te hace diferente…" />
        </div>
        <div className="grid2">
          <div className="field">
            <label htmlFor="horario">Horario</label>
            <input id="horario" name="horario" placeholder="L–V 9am–6pm, S 10am–2pm" />
          </div>
          <div className="field">
            <label htmlFor="precio">{t?.key === 'alquiler' ? 'Precio por día ($)' : 'Precio desde ($)'}</label>
            <input id="precio" name="precio" inputMode="decimal" placeholder="Ej. 15" />
          </div>
        </div>
      </fieldset>

      {/* Paso 3: ubicación */}
      <fieldset className={`lstep ${styles.step}`} data-form-area="ubicacion" hidden={step !== 2}>
        <legend><AreaIcon area="ubicacion" />¿Dónde queda?</legend>
        <div className="grid2">
          <div className="field">
            <label htmlFor="pueblo">Pueblo *</label>
            <input id="pueblo" name="pueblo" placeholder="Ej. Bayamón" />
          </div>
          <div className="field">
            <label htmlFor="direccion">{t?.key === 'servicio' ? 'Dirección (opcional si vas a casa del cliente)' : 'Dirección'}</label>
            <input id="direccion" name="direccion" placeholder="Calle, número, carretera…" />
          </div>
        </div>
        <button type="button" className={`btn-s ${gps ? 'green' : 'ghost'}`} onClick={ubicar}>
          {gps ? '✓ Ubicación exacta guardada' : '📍 Estoy en el negocio: usar mi ubicación'}
        </button>
        <small className="sub">{gpsMsg || 'Así sales en el punto exacto del mapa.'}</small>
        {gps && (
          <>
            <input type="hidden" name="lat" value={gps.lat} />
            <input type="hidden" name="lng" value={gps.lng} />
          </>
        )}
      </fieldset>

      {/* Paso 4: contacto */}
      <fieldset className={`lstep ${styles.step}`} data-form-area="contacto" hidden={step !== 3}>
        <legend><AreaIcon area="contacto" />¿Cómo te contactan?</legend>
        <div className="grid2">
          <div className="field">
            <label htmlFor="telefono">Teléfono</label>
            <input id="telefono" name="telefono" type="tel" placeholder="787 / 939" />
          </div>
          <div className="field">
            <label htmlFor="whatsapp">WhatsApp</label>
            <input id="whatsapp" name="whatsapp" type="tel" placeholder="Si es otro número" />
          </div>
        </div>
        <div className="field">
          <label htmlFor="website">Página web</label>
          <input id="website" name="website" inputMode="url" placeholder="minegocio.com" />
        </div>
        <label className="panel" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, cursor: 'pointer' }}>
          <input type="checkbox" name="reservas" defaultChecked={t?.key === 'alquiler'} style={{ width: 22, height: 22 }} />
          <span style={{ fontWeight: 700, fontSize: 14 }}>Quiero recibir reservas y citas por Pichea</span>
        </label>
      </fieldset>

      {/* Paso 5: fotos y videos */}
      <fieldset className={`lstep ${styles.step}`} data-form-area="media" hidden={step !== 4}>
        <legend><AreaIcon area="media" />Fotos y videos</legend>
        <p className="sub" style={{ margin: 0 }}>Los negocios con fotos reciben muchas más visitas. Puedes saltar este paso y añadirlas luego.</p>
        <button type="button" className="up-main" onClick={() => mainRef.current?.click()} style={main ? { backgroundImage: `url(${main.preview})` } : undefined}>
          {!main && (
            <span>
              <strong>+ Foto principal</strong>
              <small>La que sale en la portada · JPG o PNG</small>
            </span>
          )}
          {main && !main.url && !main.error && (
            <span className="up-bar big">
              <i style={{ width: `${main.progress}%` }} />
            </span>
          )}
          {main?.error && <span className="up-err">{main.error}</span>}
        </button>
        <input ref={mainRef} type="file" accept="image/*" hidden onChange={(e) => onMain(e.target.files)} />
        {main?.url && <input type="hidden" name="photo_url" value={main.url} />}

        <div className="up-grid">
          {fotos.map((u) => (
            <Thumb key={u.id} u={u} onRemove={() => setFotos((l) => l.filter((x) => x.id !== u.id))} />
          ))}
          {fotos.length < MAX_FOTOS && (
            <button type="button" className="up-add" onClick={() => fotosRef.current?.click()}>
              <strong>+</strong>
              <small>Más fotos</small>
            </button>
          )}
        </div>
        <input ref={fotosRef} type="file" accept="image/*" multiple hidden onChange={(e) => { onMany(e.target.files, 'img'); e.target.value = ''; }} />
        {fotos.filter((u) => u.url).map((u) => (
          <input key={u.id} type="hidden" name="gallery" value={u.url} />
        ))}

        <div className="up-grid">
          {videos.map((u) => (
            <Thumb key={u.id} u={u} onRemove={() => setVideos((l) => l.filter((x) => x.id !== u.id))} />
          ))}
          {videos.length < MAX_VIDEOS && (
            <button type="button" className="up-add" onClick={() => vidRef.current?.click()}>
              <strong>▶</strong>
              <small>Subir video</small>
            </button>
          )}
        </div>
        <input ref={vidRef} type="file" accept="video/*" multiple hidden onChange={(e) => { onMany(e.target.files, 'video'); e.target.value = ''; }} />
        {videos.filter((u) => u.url).map((u) => (
          <input key={u.id} type="hidden" name="video_file" value={u.url} />
        ))}
        <div className="field">
          <label htmlFor="video_links">O pega enlaces de reels y videos</label>
          <textarea id="video_links" name="video_links" rows={2} placeholder="YouTube, Instagram, TikTok o Facebook (uno por línea)" />
        </div>
        {avisos.length > 0 && (
          <div className="info" style={{ background: '#FFF4D6', color: '#8A5A00', fontWeight: 600 }}>
            {avisos.map((a) => (
              <div key={a}>{a}</div>
            ))}
          </div>
        )}
      </fieldset>

      {/* Paso 6: Google y redes */}
      <fieldset className={`lstep ${styles.step}`} data-form-area="redes" hidden={step !== 5}>
        <legend><AreaIcon area="redes" />Google y redes sociales</legend>
        <p className="sub" style={{ margin: 0 }}>Opcional. Así la gente ve tus reseñas de Google y te sigue.</p>
        <div className="field">
          <label htmlFor="google_url">Enlace de Google (Maps o perfil de negocio)</label>
          <input id="google_url" name="google_url" inputMode="url" placeholder="https://maps.app.goo.gl/…" />
        </div>
        <div className="grid2">
          <div className="field">
            <label htmlFor="instagram">Instagram</label>
            <input id="instagram" name="instagram" placeholder="@minegocio" />
          </div>
          <div className="field">
            <label htmlFor="facebook">Facebook</label>
            <input id="facebook" name="facebook" placeholder="minegocio" />
          </div>
        </div>
        <div className="field">
          <label htmlFor="tiktok">TikTok</label>
          <input id="tiktok" name="tiktok" placeholder="@minegocio" />
        </div>
      </fieldset>

      {/* Paso 7: herramientas */}
      <fieldset className={`lstep ${styles.step}`} data-form-area="amenidades" hidden={step !== 6}>
        <legend><AreaIcon area="amenidades" />¿Qué quieres hacer en Pichea?</legend>
        <p className="sub" style={{ margin: 0 }}>Marca todo lo que vas a usar. Lo puedes cambiar luego en Mi negocio → Herramientas del negocio.</p>
        <div style={{ display: 'grid', gap: 8 }}>
          {AREAS.map((a) => {
            const on = (areas || []).includes(a.key);
            return (
              <label key={a.key} className="panel" style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, cursor: 'pointer', borderColor: on ? '#F52235' : undefined }}>
                <input
                  type="checkbox"
                  name="modulos"
                  value={a.key}
                  checked={on}
                  onChange={(e) => setAreas((x) => (e.target.checked ? [...(x || []), a.key] : (x || []).filter((k) => k !== a.key)))}
                  style={{ width: 22, height: 22, flexShrink: 0, marginTop: 2 }}
                />
                <span style={{ display: 'grid', gap: 2 }}>
                  <b style={{ fontSize: 14 }}>
                    {a.label}
                    {'pro' in a && a.pro ? ' · Pro' : ''}
                  </b>
                  <span className="sub" style={{ fontSize: 13 }}>{a.desc}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {/* Paso 8: revisar */}
      <fieldset className={`lstep ${styles.step}`} data-form-area="revisar" hidden={step !== 7}>
        <legend><AreaIcon area="revisar" />Revisa y publica</legend>
        <div className={`wz-sum ${styles.summary}`}>
          {main?.preview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={main.preview} alt="" />
          )}
          <Row k="Tipo" v={t?.name} />
          <Row k="Nombre" v={summary.nombre} />
          <Row k="Categoría" v={catLabel} />
          <Row k="Alquila" v={cat === 'alquileres' ? getRentalType(rental)?.label : undefined} />
          <Row k="Pueblo" v={summary.pueblo} />
          <Row k="Dirección" v={summary.direccion} />
          <Row k="Teléfono" v={summary.telefono} />
          <Row k="WhatsApp" v={summary.whatsapp} />
          <Row k="Horario" v={summary.horario} />
          <Row k="Precio desde" v={summary.precio ? `$${summary.precio}` : undefined} />
          <Row k="Fotos" v={`${(main?.url ? 1 : 0) + fotos.filter((u) => u.url).length}${videos.length ? ` · ${videos.length} videos` : ''}`} />
          <Row k="Reservas" v={summary.reservas ? 'Sí' : 'No'} />
          <Row k="Herramientas" v={AREAS.filter((a) => (areas || []).includes(a.key)).map((a) => a.label).join(', ') || undefined} />
        </div>
        <p className="sub" style={{ margin: 0 }}>Lo revisamos y lo publicamos, normalmente el mismo día. Después lo editas cuando quieras desde tu panel.</p>
      </fieldset>

      {err && <div className="wz-err" role="alert">{err}</div>}
      <div className="wz-nav">
        {step > 0 && (
          <button type="button" className="wz-back" onClick={() => go(step - 1)}>
            ← Atrás
          </button>
        )}
        {step === 0 ? null : step < STEPS.length - 1 ? (
          <button type="button" className="cta grad" style={{ flex: 1 }} onClick={() => go(step + 1)}>
            {step === 4 && !main && !fotos.length ? 'Saltar por ahora →' : step === 6 ? 'Revisar →' : 'Siguiente →'}
          </button>
        ) : (
          <Submit busy={busy} />
        )}
      </div>
    </form>
  );
}
