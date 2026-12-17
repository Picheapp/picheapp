'use client';

import PlacePicker from './PlacePicker';
import { useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { createListing } from '@/app/actions';
import { createClient } from '@/lib/supabase/client';

type Up = { id: string; name: string; kind: 'img' | 'video'; preview: string; url?: string; error?: string; progress: number };

const MAX_FOTOS = 12;
const MAX_VIDEOS = 4;
const MB = 1024 * 1024;

function Submit({ busy }: { busy: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="cta" disabled={pending || busy}>
      {busy ? 'Subiendo archivos…' : pending ? 'Publicando…' : 'Enviar a revisión'}
    </button>
  );
}

export default function ListingForm({
  google,
  categories,
  initialCategory,
  userId,
}: {
  google?: boolean;
  categories: { slug: string; label: string }[];
  initialCategory?: string;
  userId: string;
}) {
  const [main, setMain] = useState<Up | null>(null);
  const [fotos, setFotos] = useState<Up[]>([]);
  const [videos, setVideos] = useState<Up[]>([]);
  const [gps, setGps] = useState<{ lat: number; lng: number } | null>(null);
  const [previewName, setPreviewName] = useState('');
  const [previewCategory, setPreviewCategory] = useState(initialCategory || categories[0]?.slug || '');
  const [previewTown, setPreviewTown] = useState('');
  const [previewAbout, setPreviewAbout] = useState('');
  const [previewPhone, setPreviewPhone] = useState('');
  const previewCatLabel = categories.find((c) => c.slug === previewCategory)?.label || 'Categoría';
  const completion = [previewName.trim(), previewCategory, previewTown.trim(), main?.url, previewAbout.trim(), previewPhone.trim()].filter(Boolean).length;
  const completionPercent = Math.round((completion / 6) * 100);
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

  return (
    <form className="form lform" action={createListing}>
      <div className="panel">
        <h3>Tu negocio en Pichea</h3>
        <p>Llena lo que tengas. Mientras más completo, más clientes te encuentran. Lo revisamos y lo publicamos, normalmente el mismo día.</p>
      </div>

      <aside className="publish-preview" aria-live="polite">
        <div className="publish-preview-top"><span>VISTA PREVIA</span><span>{completionPercent}% completo</span></div>
        <div className="publish-progress"><i style={{ width: `${completionPercent}%` }} /></div>
        <div className="publish-card">
          <div className="publish-cover" style={main ? { backgroundImage: `url("${main.preview}")` } : undefined}>
            {!main && <span>Tu foto principal aparecerá aquí</span>}
            <b>{previewCatLabel}</b>
          </div>
          <div className="publish-card-body">
            <h3>{previewName || 'Nombre de tu negocio'}</h3>
            <p>{previewTown || 'Pueblo'}{previewPhone ? ` · ${previewPhone}` : ''}</p>
            <span>{previewAbout || 'Añade una descripción para que tus clientes sepan qué ofreces.'}</span>
            <div className="publish-preview-actions"><i>Ver negocio</i><i>Contactar</i></div>
          </div>
        </div>
        <small>Así se verá tu negocio cuando lo encuentren en Pichea.</small>
      </aside>

      {/* 1. Fotos y videos */}
      <fieldset className="lstep">
        <legend>
          <b>1</b> Fotos y videos
        </legend>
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

      {/* 2. Información */}
      <fieldset className="lstep">
        <legend>
          <b>2</b> Información
        </legend>
        <div className="field">
          <label htmlFor="nombre">Nombre del negocio *</label>
          <input id="nombre" name="nombre" required maxLength={120} value={previewName} onChange={(e) => setPreviewName(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="categoria">Categoría *</label>
          <select id="categoria" name="categoria" value={previewCategory} onChange={(e) => setPreviewCategory(e.target.value)}>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="detalles">Sobre tu negocio</label>
          <textarea id="detalles" name="detalles" rows={4} placeholder="Qué ofreces, qué te hace diferente…" value={previewAbout} onChange={(e) => setPreviewAbout(e.target.value)} />
        </div>
        <div className="grid2">
          <div className="field">
            <label htmlFor="horario">Horario</label>
            <input id="horario" name="horario" placeholder="L–V 9am–6pm, S 10am–2pm" />
          </div>
          <div className="field">
            <label htmlFor="precio">Precio desde ($)</label>
            <input id="precio" name="precio" inputMode="decimal" placeholder="Ej. 15" />
          </div>
        </div>
      </fieldset>

      {/* 3. Ubicación */}
      <fieldset className="lstep">
        <legend>
          <b>3</b> Ubicación
        </legend>
        <div className="grid2">
          <div className="field">
            <label htmlFor="pueblo">Pueblo *</label>
            <input id="pueblo" name="pueblo" required placeholder="Ej. Bayamón" value={previewTown} onChange={(e) => setPreviewTown(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="direccion">Dirección</label>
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

      {/* 4. Contacto */}
      <fieldset className="lstep">
        <legend>
          <b>4</b> Contacto
        </legend>
        <div className="grid2">
          <div className="field">
            <label htmlFor="telefono">Teléfono</label>
            <input id="telefono" name="telefono" type="tel" placeholder="787 / 939" value={previewPhone} onChange={(e) => setPreviewPhone(e.target.value)} />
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
      </fieldset>

      {/* 5. Google y redes */}
      <fieldset className="lstep">
        <legend>
          <b>5</b> Google y redes sociales
        </legend>
        <div className="field">
          {google && <PlacePicker key={previewName+':'+previewTown} name={previewName} town={previewTown}/>}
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

      <label className="panel" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, cursor: 'pointer' }}>
        <input type="checkbox" name="reservas" style={{ width: 22, height: 22 }} />
        <span style={{ fontWeight: 700, fontSize: 14 }}>Quiero recibir reservas y citas por Pichea</span>
      </label>
      <Submit busy={busy} />
    </form>
  );
}
