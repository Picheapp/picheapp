"use client";
/**
 * Importer de negocios de Pichea: Buscar → Vista previa → Pendientes → Aprobar o rechazar → Directorio.
 * Habla con /api/admin/importer/*. Solo para admins de Pichea.
 */
import { useCallback, useEffect, useMemo, useState } from "react";

const PUEBLOS = ["Adjuntas","Aguada","Aguadilla","Aguas Buenas","Aibonito","Añasco","Arecibo","Arroyo","Barceloneta","Barranquitas","Bayamón","Cabo Rojo","Caguas","Camuy","Canóvanas","Carolina","Cataño","Cayey","Ceiba","Ciales","Cidra","Coamo","Comerío","Corozal","Culebra","Dorado","Fajardo","Florida","Guánica","Guayama","Guayanilla","Guaynabo","Gurabo","Hatillo","Hormigueros","Humacao","Isabela","Jayuya","Juana Díaz","Juncos","Lajas","Lares","Las Marías","Las Piedras","Loíza","Luquillo","Manatí","Maricao","Maunabo","Mayagüez","Moca","Morovis","Naguabo","Naranjito","Orocovis","Patillas","Peñuelas","Ponce","Quebradillas","Rincón","Río Grande","Sabana Grande","Salinas","San Germán","San Juan","San Lorenzo","San Sebastián","Santa Isabel","Toa Alta","Toa Baja","Trujillo Alto","Utuado","Vega Alta","Vega Baja","Vieques","Villalba","Yabucoa","Yauco"];
const ROJO = "#F52235", NAVY = "#000000", FONDO = "#F5F7FA";

type Candidato = {
  id: string; estado: string; nombre: string; pueblo: string; categoria: string; telefono: string | null;
  sitio_web: string | null; google_place_id: string | null; datos: any; ia: any; solo_google: string[];
  duplicado_de: string | null; created_at: string;
};
type Config = { fuentes: { platea: boolean; web: boolean; google: boolean; claude: boolean }; categorias: string[] };

const caja: React.CSSProperties = { padding: 8, borderRadius: 8, border: "1px solid #ccd3dd", fontSize: 14, width: "100%" };
const boton = (color = ROJO, activo = true): React.CSSProperties => ({
  background: activo ? color : "#9aa3af", color: "#fff", border: 0, borderRadius: 8, padding: "9px 14px", fontWeight: 600, cursor: activo ? "pointer" : "default",
});
const tarjeta: React.CSSProperties = { background: "#fff", borderRadius: 12, overflow: "hidden", boxShadow: "0 1px 3px rgba(0,0,0,.08)" };

async function llamar<T = any>(ruta: string, body?: unknown): Promise<T> {
  const r = await fetch(`/api/admin/importer/${ruta}`, body
    ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
    : { cache: "no-store" });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data?.error ?? `Error ${r.status}`);
  return data as T;
}

function fotoDe(c: Candidato): string | null {
  const f = (c.datos?.fotos ?? []).find((x: any) => !String(x.url).startsWith("google-photo:"));
  if (f) return f.url;
  const g = (c.datos?.fotos ?? []).find((x: any) => String(x.url).startsWith("google-photo:"));
  return g ? `/api/admin/importer/foto?foto=${encodeURIComponent(g.url.slice(13))}&w=600` : null;
}

function TarjetaNegocio({ c, marcado, alMarcar, extra }: { c: Candidato; marcado: boolean; alMarcar: () => void; extra?: React.ReactNode }) {
  const d = c.datos ?? {};
  const foto = fotoDe(c);
  return (
    <article style={{ ...tarjeta, outline: marcado ? `2px solid ${ROJO}` : "none" }}>
      {foto ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={foto} alt={c.nombre} referrerPolicy="no-referrer" style={{ width: "100%", height: 150, objectFit: "cover", display: "block" }} />
      ) : (
        <div style={{ height: 150, background: NAVY, color: "#fff", display: "grid", placeItems: "center" }}>Sin foto</div>
      )}
      <div style={{ padding: 12, fontSize: 13.5, lineHeight: 1.5 }}>
        <label style={{ float: "right", fontSize: 12 }}><input type="checkbox" checked={marcado} onChange={alMarcar} /> Marcar</label>
        <strong style={{ color: NAVY, fontSize: 16 }}>{c.nombre}</strong>
        <div style={{ color: "#556" }}>{c.pueblo} · {c.ia?.categoria_pichea ?? d.tipo ?? c.categoria}{d.rango_precio ? ` · ${d.rango_precio}` : ""}</div>
        {c.estado === "repetido" && <div style={{ color: "#8a6d00", fontWeight: 600 }}>Ya está en el directorio</div>}
        {c.ia?.descripcion && <p style={{ margin: "6px 0", background: FONDO, padding: 8, borderRadius: 8 }}>{c.ia.descripcion} <em style={{ color: "#778" }}>(escrita por IA, revísala)</em></p>}
        {d.telefono && <div>Tel. {d.telefono}</div>}
        {d.direccion && <div>{d.direccion}</div>}
        {d.horario && <div>Horario: {d.horario}</div>}
        {d.rating != null && <div>Google: {d.rating} ({d.cantidad_resenas} reseñas)</div>}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 4 }}>
          {d.sitio_web && <a href={d.sitio_web} target="_blank" rel="noreferrer">Web</a>}
          {d.instagram && <a href={d.instagram} target="_blank" rel="noreferrer">Instagram</a>}
          {d.facebook && <a href={d.facebook} target="_blank" rel="noreferrer">Facebook</a>}
          {d.google_maps_url && <a href={d.google_maps_url} target="_blank" rel="noreferrer">Mapa</a>}
        </div>
        {(c.solo_google?.length ?? 0) > 0 && <div style={{ fontSize: 11.5, color: "#667", marginTop: 6 }}>Solo de Google (se muestra en vivo, no se copia): {c.solo_google.join(", ")}</div>}
        {(d.fotos ?? []).length > 0 && <div style={{ fontSize: 11.5, color: "#667" }}>Fotos: {d.fotos.length}. Las de la web del negocio se muestran solo cuando el negocio da permiso.</div>}
        {(d.avisos ?? []).length > 0 && <div style={{ fontSize: 11.5, color: "#8a6d00", marginTop: 4 }}>{d.avisos.join(" · ")}</div>}
        {extra}
      </div>
    </article>
  );
}

export default function ImporterClient() {
  const [tab, setTab] = useState<"buscar" | "pendientes" | "historial">("buscar");
  const [config, setConfig] = useState<Config | null>(null);
  const [error, setError] = useState("");

  // Buscar
  const [pueblo, setPueblo] = useState("San Juan");
  const [categoria, setCategoria] = useState("restaurantes");
  const [limite, setLimite] = useState(15);
  const [paginas, setPaginas] = useState(1);
  const [usarGoogle, setUsarGoogle] = useState(false);
  const [usarIA, setUsarIA] = useState(false);
  const [soloFotos, setSoloFotos] = useState(false);
  const [verSoloFotos, setVerSoloFotos] = useState(false);
  const [leerWeb, setLeerWeb] = useState(true);
  const [pegados, setPegados] = useState("");
  const [progreso, setProgreso] = useState("");
  const [trabajando, setTrabajando] = useState(false);
  const [vista, setVista] = useState<Candidato[]>([]);

  // Pendientes
  const [pendientes, setPendientes] = useState<Candidato[]>([]);
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [historial, setHistorial] = useState<any[]>([]);

  useEffect(() => {
    llamar<Config>("config")
      .then((cf) => {
        setConfig(cf);
        if (cf.fuentes.google) setUsarGoogle(true);
        if (cf.fuentes.claude) setUsarIA(true);
      })
      .catch((e) => setError(e.message));
  }, []);

  const cargarPendientes = useCallback(async () => {
    try {
      setPendientes(await llamar<Candidato[]>("list?tipo=pendientes"));
    } catch (e: any) {
      setError(e.message);
    }
  }, []);

  const cargarHistorial = useCallback(async () => {
    try {
      setHistorial(await llamar<any[]>("list?tipo=historial"));
    } catch (e: any) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    if (tab === "pendientes") cargarPendientes();
    if (tab === "historial") cargarHistorial();
  }, [tab, cargarPendientes, cargarHistorial]);

  async function buscar() {
    setTrabajando(true); setError(""); setVista([]);
    try {
      const fuentes = ["platea", ...(usarGoogle ? ["google"] : [])];
      const urls_platea = pegados.split(/\s+/).filter((u) => u.startsWith("https://"));
      setProgreso("Buscando negocios…");
      const r = await llamar<{ job_id: string; items: any[]; avisos: string[] }>("search", {
        pueblo, categoria, limite, paginas, fuentes, urls_platea, usar_ia: usarIA,
      });
      if (r.avisos?.length) setError(r.avisos.join(" "));
      const out: Candidato[] = [];
      let saltados = 0;
      for (let i = 0; i < r.items.length; i++) {
        setProgreso(`Procesando ${i + 1} de ${r.items.length}${usarIA ? " (con IA)" : ""}…`);
        try {
          const res = await llamar<Candidato & { saltado?: boolean }>("process", { job_id: r.job_id, item: r.items[i], categoria, pueblo, usar_ia: usarIA, leer_web: leerWeb, solo_fotos: soloFotos });
          if (res.saltado) saltados++;
          else {
            out.push(res);
            setVista([...out]);
          }
        } catch (e: any) {
          console.warn(e.message);
        }
      }
      setProgreso(`Listo: ${out.length} negocios quedaron pendientes de aprobación.${saltados ? ` ${saltados} sin fotos no se guardaron.` : ""}`);
    } catch (e: any) {
      setError(e.message); setProgreso("");
    } finally {
      setTrabajando(false);
    }
  }

  async function revisar(accion: "aprobar" | "rechazar", publicar = true) {
    const ids = [...marcados];
    if (!ids.length) return;
    setTrabajando(true); setError("");
    try {
      const r = await llamar("review", { ids, accion, publicar });
      setProgreso(accion === "aprobar" ? `Aprobados: ${r.aprobados}.${r.errores?.length ? ` Con problemas: ${r.errores.join("; ")}` : ""}` : `Rechazados: ${r.rechazados}.`);
      setMarcados(new Set());
      await cargarPendientes();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setTrabajando(false);
    }
  }

  const alternar = (id: string) => setMarcados((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const visibles = useMemo(() => (verSoloFotos ? pendientes.filter((p) => fotoDe(p)) : pendientes), [pendientes, verSoloFotos]);
  const resumen = useMemo(() => ({
    total: pendientes.length, repetidos: pendientes.filter((p) => p.estado === "repetido").length,
  }), [pendientes]);

  return (
    <main style={{ fontFamily: "Inter, system-ui, sans-serif", background: FONDO, minHeight: "100vh", padding: 16, color: "#151A23" }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
        <h1 style={{ color: NAVY, margin: 0, fontSize: 22 }}>Importer de negocios</h1>
        <span style={{ color: "#667" }}>Todo entra como pendiente; nada se publica sin tu aprobación.</span>
      </div>

      {config && (
        <div style={{ display: "flex", gap: 8, margin: "12px 0", flexWrap: "wrap", fontSize: 13 }}>
          {Object.entries({ "Directorio": config.fuentes.platea, "Webs de negocios": config.fuentes.web, "Google Places": config.fuentes.google, "Claude IA": config.fuentes.claude }).map(([k, v]) => (
            <span key={k} style={{ padding: "4px 10px", borderRadius: 99, background: v ? "#e3f6ea" : "#eceff3", color: v ? "#17663a" : "#667" }}>{k}: {v ? "activo" : "sin activar"}</span>
          ))}
        </div>
      )}

      <nav style={{ display: "flex", gap: 6, marginBottom: 16 }}>
        {(["buscar", "pendientes", "historial"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} style={{ ...boton(tab === t ? ROJO : "#fff"), color: tab === t ? "#fff" : NAVY, border: `1px solid ${tab === t ? ROJO : "#ccd3dd"}` }}>
            {t === "buscar" ? "Buscar" : t === "pendientes" ? `Pendientes${pendientes.length ? ` (${pendientes.length})` : ""}` : "Historial"}
          </button>
        ))}
      </nav>

      {error && <p style={{ color: "#a11", fontWeight: 600 }}>{error}</p>}
      {progreso && <p style={{ fontWeight: 600 }}>{progreso}</p>}

      {tab === "buscar" && (
        <>
          <section style={{ ...tarjeta, padding: 16, display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", alignItems: "end" }}>
            <label>Pueblo<select style={caja} value={pueblo} onChange={(e) => setPueblo(e.target.value)}>{PUEBLOS.map((p) => <option key={p}>{p}</option>)}</select></label>
            <label>Categoría<select style={caja} value={categoria} onChange={(e) => setCategoria(e.target.value)}>{(config?.categorias ?? ["restaurantes"]).map((c) => <option key={c}>{c}</option>)}</select></label>
            <label>Máximo<input style={caja} type="number" min={1} max={60} value={limite} onChange={(e) => setLimite(Number(e.target.value))} /></label>
            <label>Páginas del directorio<input style={caja} type="number" min={1} max={5} value={paginas} onChange={(e) => setPaginas(Number(e.target.value))} /></label>
            <label><input type="checkbox" checked={leerWeb} onChange={(e) => setLeerWeb(e.target.checked)} /> Leer la web de cada negocio</label>
            <label><input type="checkbox" checked={usarGoogle} onChange={(e) => setUsarGoogle(e.target.checked)} /> Google Places {config?.fuentes.google ? "(gratis hasta el tope del mes)" : "(falta la clave de Google)"}</label>
            <label style={{ opacity: config?.fuentes.claude ? 1 : 0.5 }}><input type="checkbox" disabled={!config?.fuentes.claude} checked={usarIA} onChange={(e) => setUsarIA(e.target.checked)} /> Claude IA: descripción y categoría</label>
            <label><input type="checkbox" checked={soloFotos} onChange={(e) => setSoloFotos(e.target.checked)} /> 📷 Solo negocios con fotos</label>
            <label style={{ gridColumn: "1 / -1" }}>Opcional: enlaces de fichas del directorio, uno por línea
              <textarea style={{ ...caja, minHeight: 56 }} value={pegados} onChange={(e) => setPegados(e.target.value)} placeholder="https://…" />
            </label>
            <button style={boton(ROJO, !trabajando)} disabled={trabajando} onClick={buscar}>Buscar</button>
          </section>
          {vista.length > 0 && (
            <>
              <h3 style={{ color: NAVY }}>Vista previa · quedaron en Pendientes</h3>
              <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fill, minmax(270px, 1fr))" }}>
                {vista.map((c) => <TarjetaNegocio key={c.id} c={c} marcado={false} alMarcar={() => {}} />)}
              </div>
              <p><button style={boton(NAVY)} onClick={() => setTab("pendientes")}>Ir a aprobar</button></p>
            </>
          )}
        </>
      )}

      {tab === "pendientes" && (
        <>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 12 }}>
            <span>{resumen.total} pendientes{resumen.repetidos ? ` · ${resumen.repetidos} ya están en el directorio` : ""} · {marcados.size} marcados</span>
            <button style={{ ...boton(verSoloFotos ? ROJO : "#fff"), color: verSoloFotos ? "#fff" : NAVY, border: "1px solid #ccd3dd" }} onClick={() => setVerSoloFotos((v) => !v)}>📷 Solo con fotos</button>
            <button style={boton(NAVY)} onClick={() => setMarcados(new Set(visibles.filter((p) => p.estado === "pendiente").map((p) => p.id)))}>Marcar todos</button>
            <button style={boton("#17663a", !trabajando && marcados.size > 0)} disabled={trabajando || !marcados.size} onClick={() => revisar("aprobar", true)}>Aprobar y publicar</button>
            <button style={boton(NAVY, !trabajando && marcados.size > 0)} disabled={trabajando || !marcados.size} onClick={() => revisar("aprobar", false)}>Aprobar como borrador</button>
            <button style={boton("#a11", !trabajando && marcados.size > 0)} disabled={trabajando || !marcados.size} onClick={() => revisar("rechazar")}>Rechazar</button>
          </div>
          <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fill, minmax(270px, 1fr))" }}>
            {visibles.map((c) => <TarjetaNegocio key={c.id} c={c} marcado={marcados.has(c.id)} alMarcar={() => alternar(c.id)} />)}
          </div>
        </>
      )}

      {tab === "historial" && (
        <div style={{ ...tarjeta, padding: 12, overflowX: "auto" }}>
          <table style={{ width: "100%", fontSize: 13.5, borderCollapse: "collapse" }}>
            <thead><tr style={{ textAlign: "left", color: "#556" }}><th>Fecha</th><th>Pueblo</th><th>Categoría</th><th>Fuentes</th><th>IA</th><th>Encontrados</th><th>Procesados</th><th>Estado</th></tr></thead>
            <tbody>
              {historial.map((j) => (
                <tr key={j.id} style={{ borderTop: "1px solid #eef" }}>
                  <td>{new Date(j.created_at).toLocaleString("es-PR")}</td><td>{j.pueblo}</td><td>{j.categoria}</td>
                  <td>{(j.fuentes ?? []).map((f: string) => (f === "platea" ? "directorio" : f)).join(", ")}</td><td>{j.usar_ia ? "Sí" : "No"}</td><td>{j.encontrados}</td><td>{j.procesados}</td><td>{j.estado}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
