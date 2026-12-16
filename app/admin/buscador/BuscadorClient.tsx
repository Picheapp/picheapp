"use client";
/**
 * Admin de Pichea: Buscador de negocios.
 * Escoges pueblo y categoría, el servidor lee Platea y la web de cada negocio, ves los resultados
 * con fotos, y guardas los que quieras como NO publicados para revisarlos antes de mostrarlos.
 */
import { useMemo, useState, type CSSProperties } from "react";
import type { Negocio } from "@/lib/buscador/tipos";

const PUEBLOS = ["Adjuntas","Aguada","Aguadilla","Aguas Buenas","Aibonito","Añasco","Arecibo","Arroyo","Barceloneta","Barranquitas","Bayamón","Cabo Rojo","Caguas","Camuy","Canóvanas","Carolina","Cataño","Cayey","Ceiba","Ciales","Cidra","Coamo","Comerío","Corozal","Culebra","Dorado","Fajardo","Florida","Guánica","Guayama","Guayanilla","Guaynabo","Gurabo","Hatillo","Hormigueros","Humacao","Isabela","Jayuya","Juana Díaz","Juncos","Lajas","Lares","Las Marías","Las Piedras","Loíza","Luquillo","Manatí","Maricao","Maunabo","Mayagüez","Moca","Morovis","Naguabo","Naranjito","Orocovis","Patillas","Peñuelas","Ponce","Quebradillas","Rincón","Río Grande","Sabana Grande","Salinas","San Germán","San Juan","San Lorenzo","San Sebastián","Santa Isabel","Toa Alta","Toa Baja","Trujillo Alto","Utuado","Vega Alta","Vega Baja","Vieques","Villalba","Yabucoa","Yauco"];
const CATEGORIAS = ["restaurantes","barras","panaderias","cafes","heladerias","reposterias","chinchorros","food-trucks","que-hacer"];
const ROJO = "#F52235", NAVY = "#07182B";

export default function BuscadorClient() {
  const [pueblo, setPueblo] = useState("San Juan");
  const [categoria, setCategoria] = useState("restaurantes");
  const [paginas, setPaginas] = useState(1);
  const [limite, setLimite] = useState(15);
  const [leerWeb, setLeerWeb] = useState(true);
  const [pegados, setPegados] = useState("");
  const [estado, setEstado] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [resultados, setResultados] = useState<Negocio[]>([]);
  const [marcados, setMarcados] = useState<Set<string>>(new Set());


  const api = async (ruta: string, body: unknown) => {
    const r = await fetch(`/api/admin/buscador/${ruta}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error ?? `Error ${r.status}`);
    return j;
  };

  async function buscar() {
    setOcupado(true);
    setResultados([]);
    setMarcados(new Set());
    try {
      let fichas = pegados.split(/\s+/).filter((u) => u.startsWith("http"));
      if (!fichas.length) {
        setEstado("Buscando el listado en Platea…");
        const r = await api("listar", { pueblo, categoria, paginas });
        fichas = r.fichas;
        if (!fichas.length) {
          setEstado("No encontré negocios en el listado. Pega enlaces de fichas de Platea en el cuadro de abajo y vuelve a buscar.");
          return;
        }
      }
      fichas = fichas.slice(0, limite);
      const out: Negocio[] = [];
      for (let i = 0; i < fichas.length; i++) {
        setEstado(`Leyendo ${i + 1} de ${fichas.length}…`);
        try {
          out.push(await api("ficha", { url: fichas[i], categoria, pueblo, leerWeb }));
          setResultados([...out]);
        } catch (e: any) {
          console.warn(fichas[i], e.message);
        }
      }
      setMarcados(new Set(out.map((n) => n.slug)));
      setEstado(`Listo: ${out.length} negocios. Revisa y guarda los que quieras.`);
    } catch (e: any) {
      setEstado(`Error: ${e.message}`);
    } finally {
      setOcupado(false);
    }
  }

  async function guardar() {
    const negocios = resultados.filter((n) => marcados.has(n.slug));
    setOcupado(true);
    try {
      const r = await api("guardar", { negocios });
      setEstado(`Guardados como pendientes: ${r.nuevos} nuevos${r.repetidos ? ` (${r.repetidos} ya estaban en Pichea)` : ""}. Revísalos en Administración › Negocios.`);
    } catch (e: any) {
      setEstado(`Error al guardar: ${e.message}`);
    } finally {
      setOcupado(false);
    }
  }

  function bajar(tipo: "json" | "csv") {
    const datos = resultados.filter((n) => marcados.has(n.slug));
    let texto = JSON.stringify(datos, null, 2);
    if (tipo === "csv") {
      const cols = ["nombre", "categoria", "pueblo", "telefono", "email", "sitio_web", "direccion", "horario", "tipo", "rango_precio", "latitud", "longitud", "google_place_id", "facebook", "instagram", "tiktok", "whatsapp"];
      const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const filas = datos.map((n: any) => [...cols.map((c) => esc(n[c])), esc(n.fotos.length)].join(","));
      texto = "\ufeff" + [[...cols, "fotos"].join(","), ...filas].join("\n");
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([texto], { type: tipo === "csv" ? "text/csv" : "application/json" }));
    a.download = `negocios_${pueblo}_${categoria}.${tipo}`;
    a.click();
  }

  const totalFotos = useMemo(() => resultados.reduce((s, n) => s + n.fotos.length, 0), [resultados]);
  const caja: CSSProperties = { padding: 8, borderRadius: 8, border: "1px solid #ccd3dd", fontSize: 14 };
  const boton = (activo = true): CSSProperties => ({ background: activo ? ROJO : "#999", color: "#fff", border: 0, borderRadius: 8, padding: "10px 16px", fontWeight: 600, cursor: activo ? "pointer" : "default" });

  return (
    <div style={{ padding: "16px 20px 32px", color: "var(--text)" }}>
      <p style={{ color: "#556" }}>Fuentes: Platea PR (solo datos de contacto) y la web de cada negocio. Las fotos de las webs necesitan permiso del negocio: se ven aquí, pero no se guardan. Lo que guardes entra como pendiente, sin publicar.</p>

      <section style={{ background: "#fff", borderRadius: 12, padding: 16, display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", alignItems: "end" }}>
        <label>Pueblo<br /><select style={caja} value={pueblo} onChange={(e) => setPueblo(e.target.value)}>{PUEBLOS.map((p) => <option key={p}>{p}</option>)}</select></label>
        <label>Categoría<br /><select style={caja} value={categoria} onChange={(e) => setCategoria(e.target.value)}>{CATEGORIAS.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>Páginas de Platea<br /><input style={caja} type="number" min={1} max={5} value={paginas} onChange={(e) => setPaginas(Number(e.target.value))} /></label>
        <label>Máximo de negocios<br /><input style={caja} type="number" min={1} max={60} value={limite} onChange={(e) => setLimite(Number(e.target.value))} /></label>
        <label><input type="checkbox" checked={leerWeb} onChange={(e) => setLeerWeb(e.target.checked)} /> Leer la web de cada negocio</label>
        <label style={{ gridColumn: "1 / -1" }}>Opcional: pega enlaces de fichas de Platea (uno por línea)<br />
          <textarea style={{ ...caja, width: "100%", minHeight: 60 }} value={pegados} onChange={(e) => setPegados(e.target.value)} placeholder="https://www.plateapr.com/directorio/metro/san-juan/restaurantes/..." />
        </label>
        <button style={boton(!ocupado)} disabled={ocupado} onClick={buscar}>Buscar</button>
      </section>

      <p style={{ fontWeight: 600 }}>{estado}</p>

      {resultados.length > 0 && (
        <>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}>
            <span>{resultados.length} negocios · {totalFotos} fotos · {marcados.size} marcados</span>
            <button style={boton(!ocupado && marcados.size > 0)} disabled={ocupado || !marcados.size} onClick={guardar}>Guardar marcados como pendientes</button>
            <button style={{ ...boton(), background: NAVY }} onClick={() => bajar("csv")}>Bajar CSV</button>
            <button style={{ ...boton(), background: NAVY }} onClick={() => bajar("json")}>Bajar JSON</button>
          </div>
          <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
            {resultados.map((n) => (
              <article key={n.slug} style={{ background: "#fff", borderRadius: 12, overflow: "hidden", border: marcados.has(n.slug) ? `2px solid ${ROJO}` : "2px solid transparent" }}>
                {n.fotos[0] ? (
                  <figure style={{ margin: 0 }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={n.fotos[0].url} alt={n.nombre} style={{ width: "100%", height: 160, objectFit: "cover" }} referrerPolicy="no-referrer" />
                    <figcaption style={{ fontSize: 11, color: "#667", padding: "4px 12px" }}>Foto de la web del negocio · pedir permiso</figcaption>
                  </figure>
                ) : (
                  <div style={{ height: 160, background: NAVY, color: "#fff", display: "grid", placeItems: "center" }}>Sin foto</div>
                )}
                <div style={{ padding: 12, fontSize: 14, lineHeight: 1.5 }}>
                  <label style={{ float: "right" }}>
                    <input type="checkbox" checked={marcados.has(n.slug)} onChange={() => {
                      const s = new Set(marcados);
                      s.has(n.slug) ? s.delete(n.slug) : s.add(n.slug);
                      setMarcados(s);
                    }} /> Guardar
                  </label>
                  <strong style={{ color: NAVY, fontSize: 16 }}>{n.nombre}</strong>
                  <div>{n.pueblo}{n.tipo ? ` · ${n.tipo}` : ""}{n.rango_precio ? ` · ${n.rango_precio}` : ""}</div>
                  {n.telefono && <div>📞 {n.telefono}</div>}
                  {n.direccion && <div>📍 {n.direccion}</div>}
                  {n.horario && <div>🕒 {n.horario}</div>}
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
                    {n.sitio_web && <a href={n.sitio_web} target="_blank" rel="noreferrer">Web</a>}
                    {n.instagram && <a href={n.instagram} target="_blank" rel="noreferrer">Instagram</a>}
                    {n.facebook && <a href={n.facebook} target="_blank" rel="noreferrer">Facebook</a>}
                    {n.google_maps_url && <a href={n.google_maps_url} target="_blank" rel="noreferrer">Mapa</a>}
                  </div>
                  {n.avisos.length > 0 && <div style={{ fontSize: 12, color: "#8a6d00", marginTop: 6 }}>{n.avisos.join(" · ")}</div>}
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
