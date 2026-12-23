"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import googleMapsLogo from "./google-maps-attribution.png";
import CommonsPhotoPreview from "./CommonsPhotoPreview";
import { REVIEW_BATCH_LIMIT, selectAllPending } from "@/lib/importer/review-selection";
import RefreshListings from "./RefreshListings";
import DuplicateReview from "./DuplicateReview";
import GoogleDraft from "./GoogleDraft";
import { PUEBLOS } from "@/lib/importer/municipios";
import ImporterMiniMap, { type ImportPin } from "./ImporterMiniMap";
import styles from "./importer.module.css";
import type { Negocio } from "@/lib/buscador/tipos";

type Tab = "buscar" | "pendientes" | "actualizar" | "historial";
type Provider = "" | "claude" | "gpt";
type Candidate = { id: string; estado: string; nombre: string; pueblo: string; categoria: string; google_place_id?: string | null; datos?: Negocio | null; ia?: { descripcion?: string; categoria_pichea?: string } | null; solo_google?: string[] };
type Cuota = { usadas: number; tope: number };
type Config = { cuota_google?: Cuota | null; fuentes: { platea: boolean; web: boolean; google: boolean; claude: boolean; gpt?: boolean }; categorias: string[] };
type Job = { id: string; created_at: string; pueblo: string; categoria: string; fuentes: string[]; usar_ia?: boolean; encontrados: number; procesados: number; estado: string };
type Discovery = { id: string; nombre: string; mapa?: string | null; ya_en_pichea?: boolean | null; pichea_listing_id?: string | null; atribuciones?: { nombre: string; url?: string | null }[] };
type Search = { job_id: string; items: unknown[]; avisos?: string[]; google?: Discovery[]; cuota_google?: Cuota | null };
type Statistics = { pendientes: number; repetidos: number; aprobados: number; rechazados: number };
type Run = { scope: string; found: number; visited: number; skipped: number; issues: string[] };
const names: Record<Tab, string> = { buscar: "Buscar", pendientes: "Revisar fichas", actualizar: "Actualizar fichas", historial: "Historial" };
const captions: Record<string, string> = { pendiente: "Pendiente", repetido: "Posible duplicado", aprobado: "Aprobado", listo: "Terminado", procesando: "Procesando", error: "Con error", rechazado: "Rechazado", buscando: "Buscando" };
const display = (s: string) => s.replace(/[-_]/g, " ").replace(/^./, (c) => c.toLocaleUpperCase("es-PR"));
function message(err: unknown) { return err instanceof Error ? err.message : "No se pudo completar la solicitud."; }

async function request<T>(route: string, body?: unknown): Promise<T> {
  const r = await fetch(`/api/admin/importer/${route}`, body === undefined
    ? { cache: "no-store" }
    : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => null);
  if (r.status === 403 && r.headers.get("x-vercel-mitigated") === "challenge") {
    throw new Error("Vercel no pudo verificar este navegador. La solicitud no llegó a Pichea.");
  }
  if (r.status === 401) throw new Error(data?.error || "Tu sesión de administrador no está activa. Vuelve a iniciar sesión.");
  if (!r.ok || data === null) throw new Error(data?.error || `El servidor respondió ${r.status}.`);
  return data as T;
}
function link(value?: string | null) {
  if (!value) return null;
  try { const u = new URL(value); return u.protocol === "https:" || u.protocol === "http:" ? u.href : null; }
  catch { return null; }
}
function photo(c: Candidate) {
  return (c.datos?.fotos ?? []).find((f) => f.puede_guardarse === true && f.fuente !== "google_places" && link(f.url));
}
function pin(c: Candidate): ImportPin[] {
  const d = c.datos;
  if (!d || c.google_place_id || d.google_place_id || d.google_maps_url || (d.fuentes ?? []).some((s) => s.startsWith("google_places:"))) return [];
  if ((c.solo_google ?? []).some((s) => s === "latitud" || s === "longitud")) return [];
  if (typeof d.latitud !== "number" || typeof d.longitud !== "number" || !Number.isFinite(d.latitud) || !Number.isFinite(d.longitud) || d.latitud < 17.8 || d.latitud > 18.6 || d.longitud < -67.5 || d.longitud > -65.1) return [];
  return [{ id: c.id, nombre: c.nombre, lat: d.latitud, lng: d.longitud }];
}

function CandidateCard({ c, checked, toggle, disabled, onChanged, onPhoto }: { c: Candidate; checked?: boolean; toggle?: () => void; disabled?: boolean; onChanged?: () => void; onPhoto?: () => void }) {
  const data = c.datos;
  const f = photo(c);
  const web = link(data?.sitio_web);
  return <article className={styles.candidate} data-selected={checked || undefined}>
    {f && <figure className={styles.photo}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={f.url} alt={c.nombre} loading="lazy" referrerPolicy="no-referrer" />
      {(f.atribucion || f.licencia) && <figcaption>{[f.atribucion, f.licencia].filter(Boolean).join(" · ")}</figcaption>}
    </figure>}
    <div className={styles.candidateBody}>
      <div className={styles.candidateHead}>
        <span className={styles.pill}>{captions[c.estado] ?? display(c.estado)}</span>
        {toggle && (c.estado === "pendiente" || c.estado === "repetido") && <label className={styles.selectBox}><input type="checkbox" aria-label={`Marcar ${c.nombre}`} checked={checked} disabled={disabled} onChange={toggle}/> {c.estado === "repetido" ? "Marcar para descartar" : "Marcar"}</label>}
      </div>
      <h3>{c.nombre}</h3>
      <p className={styles.note}>{c.pueblo} · {display(c.ia?.categoria_pichea || data?.tipo || c.categoria)}</p>
      {data?.direccion && <p>{data.direccion}</p>}
      {data?.telefono && <p>{data.telefono}</p>}
      {data?.horario && <details><summary>Horario del negocio</summary><p>{data.horario}</p></details>}
      {c.ia?.descripcion && <details><summary>Sugerencia de IA</summary><p>{c.ia.descripcion}</p></details>}
      {web && <a href={web} target="_blank" rel="noreferrer">Web del negocio ↗</a>}
      {data?.avisos?.length ? <details><summary>Avisos de la ficha</summary><ul>{data.avisos.map((a, i) => <li key={i}>{a}</li>)}</ul></details> : null}
      {!f && <p className={styles.note}>Sin foto autorizada</p>}
      {onChanged && <CommonsPhotoPreview business={c.nombre} candidateId={c.estado === "pendiente" ? c.id : undefined} onAttached={onPhoto} />}
      {c.estado === "repetido" && onChanged && <DuplicateReview id={c.id} address={data?.direccion} phone={data?.telefono} disabled={disabled} onChanged={onChanged} />}
    </div>
  </article>;
}

export default function ImporterClient({ initialTab = "buscar" }: { initialTab?: Tab }) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [config, setConfig] = useState<Config | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [progress, setProgress] = useState("");
  const [busy, setBusy] = useState(false);
  const [town, setTown] = useState("San Juan");
  const [category, setCategory] = useState("restaurantes");
  const [max, setMax] = useState("15");
  const [pages, setPages] = useState("1");
  const [useGoogle, setGoogle] = useState(false);
  const [useDirectory, setDirectory] = useState(true);
  const [keyword, setKeyword] = useState("");
  const [useWeb, setWeb] = useState(true);
  const [provider, setProvider] = useState<Provider>("");
  const [withPhoto, setWithPhoto] = useState(false);
  const [onlyPhotos, setOnlyPhotos] = useState(false);
  const [urls, setUrls] = useState("");
  const [official, setOfficial] = useState("");
  const [statistics, setStatistics] = useState<Statistics | null>(null);
  const [queue, setQueue] = useState<Candidate[] | null>(null);
  const [queueError, setQueueError] = useState("");
  const [history, setHistory] = useState<Job[] | null>(null);
  const [historyError, setHistoryError] = useState("");
  const [run, setRun] = useState<Run | null>(null);
  const [preview, setPreview] = useState<Candidate[]>([]);
  const [google, setGoogleResults] = useState<Discovery[]>([]);
  const [checked, setChecked] = useState<Set<string>>(new Set());

  useEffect(() => {
    request<Config>("config").then(setConfig).catch((e) => setError(message(e)));
  }, []);
  const loadQueue = useCallback(async () => {
    setQueueError("");
    void request<Statistics>("list?tipo=estadisticas").then((value) => {
      setStatistics(typeof value.pendientes === "number" && typeof value.repetidos === "number" &&
        typeof value.aprobados === "number" && typeof value.rechazados === "number" ? value : null);
    }).catch(() => setStatistics(null));
    try { setQueue(await request<Candidate[]>("list?tipo=pendientes")); }
    catch (e) { setQueueError(message(e)); }
  }, []);
  const loadHistory = useCallback(async () => {
    setHistoryError("");
    try { setHistory(await request<Job[]>("list?tipo=historial")); }
    catch (e) { setHistoryError(message(e)); }
  }, []);
  useEffect(() => { void loadQueue(); }, [loadQueue]);
  useEffect(() => {
    if (tab === "pendientes") void loadQueue();
    if (tab === "historial") void loadHistory();
  }, [tab, loadQueue, loadHistory]);

  const visible = useMemo(() => onlyPhotos ? (queue ?? []).filter(photo) : (queue ?? []), [queue, onlyPhotos]);
  const pendingBatch = useMemo(() => selectAllPending(visible), [visible]);
  const eligibleSelected = visible.filter(c => c.estado === "pendiente" && checked.has(c.id));
  const current = tab === "buscar" && run && !busy ? preview : tab === "pendientes" ? visible : queue;
  const pins = useMemo(() => (current ?? []).flatMap(pin), [current]);
  const ready = queue?.filter((c) => c.estado === "pendiente").length;
  const repeated = queue?.filter((c) => c.estado === "repetido").length;
  const queuePhotos = queue?.filter(photo).length;
  const runPending = preview.filter((c) => c.estado === "pendiente").length;
  const runDuplicates = preview.filter((c) => c.estado === "repetido").length;
  const options = config?.categorias.length ? config.categorias : ["restaurantes"];
  const onlyAvailable = config?.fuentes;
  const toggle = (id: string) => setChecked((previous) => {
    const next = new Set(previous);
    if (next.has(id)) next.delete(id);
    else if (next.size < REVIEW_BATCH_LIMIT) next.add(id);
    return next;
  });

  async function search(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !config) return;
    setBusy(true); setError(""); setNotice(""); setPreview([]); setGoogleResults([]); setRun(null);
    setProgress("Buscando negocios…");
    const sourceList = [...(useDirectory && config.fuentes.platea ? ["platea"] : []), ...(useGoogle && config.fuentes.google ? ["google"] : [])];
    const useProvider = provider && config.fuentes[provider] ? provider : "";
    const engine = { usar_ia: Boolean(useProvider), ...(useProvider ? { proveedor_ia: useProvider } : {}) };
    try {
      const response = await request<Search>("search", {
        pueblo: town, categoria: category, limite: Number(max), paginas: Number(pages), fuentes: sourceList,
        urls_platea: urls.split(/\s+/).filter((u) => u.startsWith("https://")),
        urls_web: config.fuentes.web ? official.split(/\s+/).filter((u) => u.startsWith("https://")) : [],
        consulta_google: useGoogle ? keyword : undefined,
        ...engine,
      });
      if (response.avisos?.length) setNotice(response.avisos.join(" "));
      setGoogleResults(response.google ?? []);
      if (response.cuota_google !== undefined) setConfig((c) => c && ({ ...c, cuota_google: response.cuota_google }));
      const out = new Map<string, Candidate>();
      let skipped = 0;
      const issues: string[] = [];
      const scope = `${town} · ${display(category)}`;
      setRun({ scope, found: response.items.length, visited: 0, skipped, issues });
      for (const [i, item] of response.items.entries()) {
        setProgress(`Procesando ficha ${i + 1} de ${response.items.length}…`);
        try {
          const saved = await request<Candidate | { saltado: true }>("process", {
            job_id: response.job_id, item, categoria: category, pueblo: town, ...engine,
            leer_web: useWeb && config.fuentes.web, solo_fotos: withPhoto,
          });
          if ("saltado" in saved) skipped++;
          else if (saved?.id) { out.set(saved.id, saved); setPreview([...out.values()]); }
          else throw new Error("La ficha no regresó un identificador.");
        } catch (e) { issues.push(`Ficha ${i + 1}: ${message(e)}`); }
        setRun({ scope, found: response.items.length, visited: i + 1, skipped, issues: [...issues] });
      }
      setProgress(response.items.length ? "Búsqueda terminada." : "No se encontraron fichas para importar con estos filtros.");
    } catch (e) { setError(message(e)); setProgress(""); }
    finally { setBusy(false); void loadQueue(); }
  }

  async function review(action: "aprobar" | "rechazar", publish: boolean) {
    const ids = action === "aprobar" ? eligibleSelected.map(c => c.id) : visible.filter(c=>checked.has(c.id)).map(c=>c.id);
    if (busy || !ids.length) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const r = await request<{ aprobados?: number; rechazados?: number; aprobados_ids?: string[]; errores?: string[] }>("review", { ids, accion: action, publicar: publish });
      setProgress(action === "aprobar" ? `${r.aprobados ?? 0} ${publish ? "publicadas" : "guardadas como borrador"}.` : `${r.rechazados ?? 0} rechazadas.`);
      if (r.errores?.length) setNotice(r.errores.join(" · "));
      if (action === "aprobar" && r.errores?.length) {
        const finished = new Set(r.aprobados_ids ?? []);
        setChecked((selected) => new Set([...selected].filter((id) => !finished.has(id))));
      } else setChecked(new Set());
      await loadQueue();
    } catch (e) { setError(message(e)); }
    finally { setBusy(false); }
  }

  const stats = [
    { label: "Por revisar", value: statistics?.pendientes ?? ready, detail: "Aún no están publicadas" },
    { label: "Posibles duplicados", value: statistics?.repetidos ?? repeated, detail: "En la bandeja de revisión" },
    { label: "Con foto autorizada", value: queuePhotos, detail: "De las fichas cargadas" },
  ];

  return <main className={styles.root}>
    <header className={styles.hero}>
      <div><p className={styles.eyebrow}>Pichea / Administración</p><h1>Importador de negocios</h1><p>Encuentra negocios de Puerto Rico, revisa la fuente y aprueba lo que irá al directorio.</p></div>
      <span className={styles.heroBadge}>Revisión manual</span>
    </header>
    <div className={styles.stats} aria-label="Estadísticas de la bandeja">
      {stats.map((s) => <div key={s.label} className={styles.stat}>
        <span>{s.label}</span><strong>{s.value ?? "—"}</strong><small>{s.detail}</small>
      </div>)}
    </div>
    {(queueError || queue?.length === 300) && <p className={styles.note} role="status">{queueError ? `No se pudo actualizar la bandeja: ${queueError}` : "La bandeja y su mapa muestran hasta las últimas 300 fichas."}</p>}
    <nav className={styles.nav} aria-label="Secciones del importador">
      {(["buscar", "pendientes", "actualizar", "historial"] as const).map((t, i) => <button type="button" key={t} onClick={() => { setTab(t); setChecked(new Set()); }} aria-current={tab === t ? "page" : undefined} disabled={busy}>
        <span className={styles.step}>0{i + 1}</span> {names[t]}
      </button>)}
    </nav>

    {error && <p className={styles.error} role="alert">{error}</p>}
    {notice && <p className={styles.notice}>{notice}</p>}
    {progress && <p className={styles.progress} role="status">{progress}</p>}

    {tab === "buscar" && <>
      <div className={styles.split}>
        <form className={styles.panel} onSubmit={search}>
          <div className={styles.panelHead}><div><p className={styles.eyebrow}>Nueva búsqueda</p><h2>¿Qué negocios buscas?</h2></div></div>
          <div className={styles.fields}>
            <label>Municipio<select value={town} onChange={(e) => setTown(e.target.value)}>{PUEBLOS.map((p) => <option key={p}>{p}</option>)}</select></label>
            <label>Categoría<select value={category} onChange={(e) => setCategory(e.target.value)}>{options.map((c) => <option value={c} key={c}>{display(c)}</option>)}</select></label>
            <label>Máximo de fichas<input type="number" min={1} max={provider ? 15 : 60} required value={max} onChange={(e) => setMax(e.target.value)} /></label>
          </div>
          <div className={styles.actions}><button className={styles.primary} disabled={busy || !config || (!(useDirectory && config.fuentes.platea) && !(useGoogle && config.fuentes.google) && !(config.fuentes.web && official.trim()))}>{busy ? "Buscando…" : "Buscar negocios"}</button><small className={styles.note}>No se publica nada automáticamente.</small></div>
          <fieldset className={styles.sources}>
            <legend>Fuentes y asistencia</legend>
            <label className={styles.source}><div><strong>Directorio web</strong><small>{onlyAvailable?.platea ? "Busca fichas para revisión." : config ? "No disponible." : "Verificando conexión…"}</small></div><input type="checkbox" checked={useDirectory && !!onlyAvailable?.platea} disabled={!onlyAvailable?.platea} onChange={(e) => setDirectory(e.target.checked)} /></label>
            <label className={styles.source}><div><strong>Web del negocio</strong><small>Busca datos de contacto y horarios.</small></div><input type="checkbox" checked={useWeb && !!onlyAvailable?.web} disabled={!onlyAvailable?.web} onChange={(e) => setWeb(e.target.checked)} /></label>
            <label className={styles.source}><div><strong>Google Places</strong><small>{onlyAvailable?.google ? "Solo para consultar, no se copia al directorio." : config ? "Falta conectar Google Places." : "Verificando conexión…"}</small></div><input type="checkbox" checked={useGoogle && !!onlyAvailable?.google} disabled={!onlyAvailable?.google} onChange={(e) => setGoogle(e.target.checked)} /></label>
            {useGoogle && onlyAvailable?.google && <label className={styles.model}>Búsqueda específica en Google (opcional)<input maxLength={100} value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="Ej. panadería artesanal o brunch en Santurce"/><small>Se usa el municipio seleccionado. El resultado es solo de referencia.</small></label>}
            {config?.cuota_google && <p className={styles.note}>Google: {config.cuota_google.usadas} de {config.cuota_google.tope} consultas este mes según el límite de Pichea. No es el consumo facturado por Google.</p>}
            <label className={styles.model}>Asistente de IA<select value={provider} onChange={(e) => { const value = e.target.value as Provider; setProvider(value); if (value && Number(max) > 15) setMax("15"); }}>
              <option value="">Sin IA</option>
              <option value="claude" disabled={!onlyAvailable?.claude}>Claude{onlyAvailable?.claude ? "" : " (no disponible)"}</option>
              <option value="gpt" disabled={!onlyAvailable?.gpt}>GPT{onlyAvailable?.gpt ? "" : " (no disponible)"}</option>
            </select><small>Opcional. Sus sugerencias deben revisarse.</small></label>
          </fieldset>
          <label className={styles.official}>Webs oficiales (opcional)<textarea value={official} disabled={!onlyAvailable?.web} onChange={(e) => setOfficial(e.target.value)} placeholder="https://ejemplo.com" /><small>Un enlace HTTPS por línea. No se usan fotos sin permiso.</small></label>
          <details className={styles.advanced}>
            <summary>Opciones avanzadas</summary>
            <div className={styles.advancedFields}>
              <label>Páginas del directorio<input type="number" disabled={!useDirectory} required min={1} max={3} value={pages} onChange={(e) => setPages(e.target.value)} /></label>
              <label className={styles.selectBox}><input type="checkbox" checked={withPhoto} onChange={(e) => setWithPhoto(e.target.checked)} /> Importar solo fichas con foto autorizada</label>
              <label>Enlaces de fichas, uno por línea<textarea disabled={!useDirectory} value={urls} onChange={(e) => setUrls(e.target.value)} placeholder="https://…" /></label>
            </div>
          </details>
        </form>
        <ImporterMiniMap pins={pins} total={current?.length ?? 0} loadingQueue={!run && !queue && !queueError} />
      </div>

      {run && <section className={styles.panel} aria-label="Resultados de la búsqueda">
        <div className={styles.panelHead}><div><p className={styles.eyebrow}>Esta búsqueda</p><h2>{run.scope}</h2></div><button type="button" onClick={() => setTab("pendientes")} disabled={busy}>Abrir bandeja</button></div>
        <div className={styles.chips}>
          <span>{run.visited}/{run.found} procesadas</span><span>{runPending} por revisar</span><span>{runDuplicates} posibles duplicados</span><span>{run.skipped} omitidas</span><span>{run.issues.length} errores</span>
        </div>
        {run.issues.length > 0 && <details className={styles.advanced}><summary>Ver errores de procesamiento</summary><ul>{run.issues.map((a, i) => <li key={i}>{a}</li>)}</ul></details>}
        {preview.length > 0 && <div className={styles.cards}>{preview.map((c) => <CandidateCard key={c.id} c={c} />)}</div>}
      </section>}

      {google.length > 0 && <section className={styles.panel} aria-label="Resultados de Google Maps">
        <div className={styles.panelHead}><div><p className={styles.eyebrow}>Consulta puntual</p><h2>Resultados de Google Maps</h2></div><span className={styles.pill}>{google.length} resultados</span></div>
        <p className={styles.note}>Estos resultados son solo de referencia y no aparecen en el mapa de importación. Para crear un borrador, confirma los datos por separado.</p>
        <div className={styles.googleBrand}><Image src={googleMapsLogo} alt="Google Maps" height={18} width={Math.round(18 * googleMapsLogo.width / googleMapsLogo.height)} unoptimized /></div>
        <ul className={styles.discover}>{google.map((g) => <li key={g.id}><strong>{g.nombre}</strong>{g.ya_en_pichea === true && <span className={styles.pill}>Ya en Pichea</span>}{link(g.mapa) && <a href={link(g.mapa)!} target="_blank" rel="noreferrer">Abrir en Google Maps ↗</a>}{g.atribuciones?.map((a, i) => link(a.url) ? <a key={i} href={link(a.url)!} target="_blank" rel="noreferrer">{a.nombre}</a> : <small key={i}>{a.nombre}</small>)}<GoogleDraft placeId={g.id} existingId={g.pichea_listing_id} town={town} category={category} towns={PUEBLOS} /></li>)}</ul>
      </section>}
    </>}

    {tab === "pendientes" && <>
      <div className={styles.split}>
        <section className={styles.panel} aria-label="Bandeja de revisión">
          <div className={styles.panelHead}><div><p className={styles.eyebrow}>Bandeja</p><h2>Revisar fichas</h2></div><span className={styles.pill}>{checked.size} marcadas</span></div>
          <p className={styles.note}>Puedes guardar o publicar fichas pendientes. Para un posible duplicado, compara la dirección y el teléfono con la ficha que ya existe.</p>
          {visible.length > 0 && !visible.some(c=>c.estado === "pendiente") && <p className={styles.selectionHint} role="status">No hay fichas nuevas para publicar en esta vista. Usa «Comparar con la ficha existente» o marca los duplicados para descartarlos.</p>}
          {checked.size > eligibleSelected.length && <p className={styles.note}>Solo {eligibleSelected.length} de las {checked.size} marcadas se pueden guardar o publicar.</p>}
          <label className={styles.selectBox}><input type="checkbox" checked={onlyPhotos} disabled={busy} onChange={(e) => { setOnlyPhotos(e.target.checked); setChecked(new Set()); }} /> Mostrar solo fichas con foto autorizada</label>
          <div className={styles.actions}>
            <button type="button" disabled={busy || !pendingBatch.length} onClick={() => setChecked(new Set(pendingBatch))}>Seleccionar todo <small>({pendingBatch.length} pendientes)</small></button>
            <button type="button" disabled={!checked.size || busy} onClick={() => setChecked(new Set())}>Desmarcar todo</button>
          </div>
          {pendingBatch.length > 0 && <p className={styles.note}>Se marcan solo fichas pendientes de esta vista, hasta {REVIEW_BATCH_LIMIT}. No se publican ni se incluyen posibles duplicados.</p>}
          <div className={styles.actions}>
            <button type="button" className={styles.primary} disabled={!eligibleSelected.length || busy} onClick={() => void review("aprobar", true)}>Aprobar y publicar</button>
            <button type="button" disabled={!eligibleSelected.length || busy} onClick={() => void review("aprobar", false)}>Guardar como borrador</button>
            <button type="button" className={styles.danger} disabled={!checked.size || busy} onClick={() => void review("rechazar", false)}>Rechazar</button>
          </div>
        </section>
        <ImporterMiniMap pins={pins} total={current?.length ?? 0} loadingQueue={!queue && !queueError} />
      </div>
      {!queue && !queueError ? <p role="status">Cargando fichas…</p> : visible.length ? <div className={styles.cards}>
        {visible.map((c) => <CandidateCard key={c.id} c={c} checked={checked.has(c.id)} toggle={() => toggle(c.id)} disabled={busy || (checked.size >= REVIEW_BATCH_LIMIT && !checked.has(c.id))} onChanged={() => { setChecked(new Set()); setNotice("Sucursal devuelta a la bandeja. No se ha publicado."); void loadQueue(); }} onPhoto={() => void loadQueue()} />)}
      </div> : !queueError && <p className={styles.notice}>{onlyPhotos ? "No hay fichas con foto autorizada." : "No hay fichas por revisar."}</p>}
    </>}

    {tab === "actualizar" && <RefreshListings />}

    {tab === "historial" && <section className={styles.panel}>
      <div className={styles.panelHead}><div><p className={styles.eyebrow}>Registro de búsquedas</p><h2>Historial de importación</h2></div><span className={styles.pill}>Últimas 50</span></div>
      {statistics && <div className={styles.chips}><span>{statistics.aprobados} fichas aprobadas (incluye borradores)</span><span>{statistics.rechazados} fichas rechazadas</span></div>}
      {historyError ? <p className={styles.error} role="alert">{historyError}</p> : !history ? <p role="status">Cargando historial…</p> : !history.length ? <p className={styles.note}>Todavía no se han registrado búsquedas.</p> : <div className={styles.tableWrap} tabIndex={0} aria-label="Tabla de historial, desliza para ver más">
        <table><thead><tr><th scope="col">Búsqueda</th><th scope="col">Fecha</th><th scope="col">Fuentes</th><th scope="col">IA</th><th scope="col">Encontradas</th><th scope="col">Procesadas</th><th scope="col">Estado</th></tr></thead>
          <tbody>{history.map((j) => <tr key={j.id}><th scope="row">{j.pueblo}<small>{display(j.categoria)}</small></th>
            <td>{new Date(j.created_at).toLocaleString("es-PR", { timeZone: "America/Puerto_Rico", dateStyle: "short", timeStyle: "short" })}</td>
            <td>{(j.fuentes ?? []).map((f) => f === "platea" ? "Directorio" : f === "google" ? "Google Places" : display(f)).join(", ") || "—"}</td>
            <td>{j.usar_ia ? "Sí" : "No"}</td><td>{j.encontrados}</td><td>{j.procesados}</td><td><span className={styles.pill}>{captions[j.estado] ?? display(j.estado)}</span></td>
          </tr>)}</tbody>
        </table>
      </div>}
    </section>}
  </main>;
}
