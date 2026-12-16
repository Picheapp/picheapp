/**
 * Platea PR (plateapr.com). Revisado el 16 dic 2026:
 * - robots.txt permite /directorio; prohíbe /api/, /monitoring, /busqueda, /en/search (aquí nunca se entra).
 * - Sin términos de uso publicados: solo se toman datos de contacto y el enlace a la ficha.
 * - No se copian descripciones (texto de Platea) ni fotos (Platea las acredita a otros).
 */
import { cargar, coordenadasGoogleMaps, enlaces, redesSociales, telefonoDeLinks, meta } from "./html";
import { Negocio, normalizarTelefono, nuevoNegocio, slugify } from "./tipos";
import { traer } from "./red";

const BASE = "https://www.plateapr.com";
const PROHIBIDO = ["/api/", "/monitoring", "/busqueda", "/en/search"];
const RX_FICHA = /\/directorio\/[a-z-]+\/[a-z0-9-]+\/[a-z0-9-]+\/(?!pagina\b)[a-z0-9-]+(?![a-z0-9/-])/g;

export const CATEGORIAS: Record<string, string[]> = {
  restaurantes: ["restaurantes", "que-comer"],
  barras: ["barras"],
  panaderias: ["panaderias"],
  cafes: ["coffee-shops"],
  heladerias: ["heladerias"],
  reposterias: ["reposterias"],
  chinchorros: ["chinchorros"],
  "food-trucks": ["food-trucks"],
  "que-hacer": ["que-hacer"],
};

export function seguro(url: string): string {
  const u = new URL(url);
  if (!["www.plateapr.com", "plateapr.com"].includes(u.host)) throw new Error(`No es una dirección de Platea: ${url}`);
  if (PROHIBIDO.some((p) => u.pathname.startsWith(p))) throw new Error(`robots.txt de Platea no permite ${u.pathname}`);
  return url;
}

/** Busca en el sitemap de Platea las páginas del pueblo y la categoría. */
export async function urlsListado(pueblo: string, categoria: string): Promise<string[]> {
  const r = await traer(`${BASE}/sitemaps/directorio.xml`);
  const xml = await r.text();
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
  const p = slugify(pueblo);
  const cats = CATEGORIAS[slugify(categoria)] ?? [slugify(categoria)];
  return cats.flatMap((c) => locs.filter((u) => new URL(u).pathname.replace(/\/$/, "").endsWith(`/${p}/${c}`)));
}

/** Saca enlaces a fichas del HTML (de los enlaces o de los datos que la página trae para armarse). */
export function enlacesDeListado(html: string): string[] {
  const vistos = new Set<string>();
  for (const m of html.replace(/\\\//g, "/").matchAll(RX_FICHA)) {
    const path = m[0];
    if (!path.includes("/pagina/")) vistos.add(BASE + path);
  }
  return [...vistos];
}

export async function listar(urlListado: string, maxPaginas = 3): Promise<string[]> {
  const fichas: string[] = [];
  for (let n = 1; n <= maxPaginas; n++) {
    const url = urlListado.replace(/\/$/, "") + (n > 1 ? `/pagina/${n}` : "");
    const r = await traer(seguro(url));
    if (!r.ok) break;
    const nuevas = enlacesDeListado(await r.text()).filter((u) => !fichas.includes(u));
    if (!nuevas.length) break;
    fichas.push(...nuevas);
  }
  return fichas;
}

export function leerFicha(html: string, url: string, categoria: string, pueblo = ""): Negocio {
  const $ = cargar(html);
  const nombre = $("h1").first().text().trim() || (meta($, "og:title") ?? "").split("|")[0].trim();
  const partes = new URL(url).pathname.split("/").filter(Boolean); // directorio/region/pueblo/categoria/slug
  const puebloUrl = partes.length >= 5 ? partes[2].split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ") : "";
  const neg = nuevoNegocio(nombre, categoria, pueblo || puebloUrl);
  neg.fuentes.push(`platea:${url}`);

  const links = enlaces($, url);
  neg.telefono = normalizarTelefono(telefonoDeLinks(links));
  $("a[href]").each((_, a) => {
    const href = new URL($(a).attr("href")!, url).toString();
    const txt = `${$(a).text()} ${$(a).attr("aria-label") ?? ""}`.toLowerCase();
    if (href.includes("google.com/maps")) {
      const c = coordenadasGoogleMaps(href);
      neg.latitud = c.lat;
      neg.longitud = c.lng;
      neg.google_place_id = c.placeId;
      neg.google_maps_url = href;
    } else if (txt.includes("sitio web") || txt.includes("website")) neg.sitio_web = href;
  });
  Object.assign(neg, redesSociales(links));

  const cats = $('[aria-label="Categorías"]').find("a, span").toArray().map((x) => $(x).text().trim()).filter(Boolean);
  neg.tipo = [...new Set(cats)].join(", ") || null;
  const precio = $('[aria-label*="Nivel de precio"]').attr("aria-label")?.match(/(\d)\s*de\s*4/);
  if (precio) neg.rango_precio = "$".repeat(Number(precio[1]));
  neg.avisos.push("Datos de contacto tomados de Platea. Su descripción y fotos no se copian.");
  return neg;
}

export async function traerFicha(url: string, categoria: string, pueblo = ""): Promise<Negocio> {
  const r = await traer(seguro(url));
  if (!r.ok) throw new Error(`Platea respondió ${r.status}`);
  return leerFicha(await r.text(), r.url || url, categoria, pueblo);
}
