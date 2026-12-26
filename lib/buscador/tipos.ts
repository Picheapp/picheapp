// Mismo formato que negocios.json del buscador en Python.
export type Foto = {
  url: string;
  fuente: "sitio_web" | "google_places" | "osm_wikimedia" | "negocio";
  atribucion?: string | null;
  atribucion_url?: string | null;
  licencia?: string | null;
  licencia_url?: string | null;
  licencia_verificada?: "commons-v1";
  puede_guardarse: boolean;
  nota?: string | null;
};

export type Negocio = {
  slug: string;
  nombre: string;
  categoria: string;
  pueblo: string;
  direccion?: string | null;
  codigo_postal?: string | null;
  telefono?: string | null;
  email?: string | null;
  sitio_web?: string | null;
  horario?: string | null;
  tipo?: string | null;
  cocina?: string | null;
  rango_precio?: string | null;
  menu_url?: string | null;
  latitud?: number | null;
  longitud?: number | null;
  coordenadas_fuente?: "web_oficial";
  google_place_id?: string | null;
  google_maps_url?: string | null;
  facebook?: string | null;
  instagram?: string | null;
  tiktok?: string | null;
  youtube?: string | null;
  whatsapp?: string | null;
  fotos: Foto[];
  fuentes: string[];
  avisos: string[];
  rating?: number | null;
  cantidad_resenas?: number | null;
  estado?: string | null;
  /** Texto de la web del negocio. Solo para la IA; no se guarda. */
  texto_web?: string | null;
  /** Campos que solo trajo Google: Google no permite copiarlos al directorio. */
  solo_google?: string[];
};

export function slugify(t: string): string {
  return (
    (t || "")
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase() || "negocio"
  );
}

export function normalizarTelefono(tel?: string | null): string | null {
  if (!tel) return null;
  let d = tel.replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("1")) d = d.slice(1);
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : tel.trim();
}

export function nuevoNegocio(nombre: string, categoria: string, pueblo: string): Negocio {
  return { slug: slugify(`${nombre}-${pueblo}`), nombre, categoria, pueblo, fotos: [], fuentes: [], avisos: [] };
}
