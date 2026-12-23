"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import styles from "./importer.module.css";

type Result = { id:string; existing:boolean; edit:string };
export default function GoogleDraft({placeId, existingId, town, category, towns}:{
  placeId:string; existingId?:string|null; town:string; category:string; towns:readonly string[];
}) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"official"|"manual">("official");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result|null>(null);
  const identified = existingId ? "/panel/editar/" + encodeURIComponent(existingId) : result?.edit;
  if (identified) return <div className={styles.googleDraft} role={result ? "status" : undefined}>
    {result && !result.existing && <span className={styles.pill}>Borrador pendiente, no publicado</span>}
    <Link href={identified}>{result && !result.existing ? "Editar borrador ↗" : "Abrir ficha existente ↗"}</Link>
  </div>;
  if (!open) return <div className={styles.googleDraft}><button type="button" onClick={() => setOpen(true)}>Crear borrador con fuente propia</button></div>;

  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/admin/importer/borrador", {
        method:"POST", headers:{"Content-Type":"application/json"}, cache:"no-store",
        body:JSON.stringify({
          placeId, mode, category, town:form.get("town"), confirmed:form.get("confirm") === "on",
          url:form.get("url"), name:form.get("name"), address:form.get("address"), phone:form.get("phone"), source:form.get("source"),
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data || typeof data.edit !== "string" || !data.edit.startsWith("/panel/editar/")) throw new Error(data?.error || "No se pudo verificar la ficha.");
      setResult(data);
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo guardar el borrador."); }
    finally { setBusy(false); }
  }

  return <form className={styles.googleDraft} onSubmit={submit} aria-label="Crear borrador con una fuente independiente">
    <label>Fuente independiente<select value={mode} disabled={busy} onChange={(e) => { setMode(e.target.value === "manual" ? "manual" : "official"); setError(""); }}>
      <option value="official">Sitio web oficial del negocio</option>
      <option value="manual">Información confirmada por separado</option>
    </select></label>
    <label>Municipio de la sucursal<select name="town" defaultValue={town} required>{towns.map((t) => <option key={t}>{t}</option>)}</select></label>
    {mode === "manual" && <>
      <label>Nombre del negocio<input name="name" required maxLength={120} /></label>
      <label>Dirección confirmada<input name="address" required maxLength={200} /></label>
      <label>Teléfono confirmado (opcional)<input type="tel" name="phone" maxLength={30} /></label>
      <label>¿Cómo lo confirmaste?<input name="source" required minLength={5} maxLength={180} placeholder="Ej. llamada con el dueño" /></label>
    </>}
    <label>URL del sitio oficial{mode === "manual" ? " (opcional)" : ""}<input type="url" name="url" maxLength={700} required={mode === "official"} placeholder="https://…" /></label>
    <label className={styles.selectBox}><input name="confirm" type="checkbox" required /> Confirmo que la fuente corresponde a esta sucursal y que no copié datos de Google Maps.</label>
    <small>Google se usa solo para descubrir el negocio. Se vincula únicamente su Place ID; no se guardan el nombre, la dirección ni las fotos de Google.</small>
    {error && <p className={styles.error} role="alert">{error}</p>}
    <div className={styles.actions}><button type="submit" className={styles.primary} disabled={busy}>{busy ? "Verificando…" : "Guardar borrador pendiente"}</button><button type="button" disabled={busy} onClick={() => { setOpen(false); setError(""); }}>Cancelar</button></div>
  </form>;
}
