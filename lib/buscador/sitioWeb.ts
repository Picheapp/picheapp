/** Lee la web del propio negocio: datos estructurados, redes, teléfono, correo y sus fotos (marcadas "pedir permiso"). */
import { cargar, direccionJsonld, emailDeLinks, enlaces, horarioJsonld, imagenesJsonld, jsonldNegocio, meta, redesSociales, telefonoDeLinks } from "./html";
import { Negocio, normalizarTelefono } from "./tipos";
import { traer } from "./red";

const NOTA = "Foto publicada por el negocio en su web. Pide permiso antes de mostrarla en Pichea.";

export function aplicarHtml(neg: Negocio, html: string, url: string, maxFotos = 4): Negocio {
  const $ = cargar(html);
  let links = enlaces($, url);
  neg.fuentes.push(`sitio_web:${url}`);
  const ld = jsonldNegocio($) ?? {};
  if (Object.keys(ld).length) {
    neg.telefono ||= normalizarTelefono(ld.telephone);
    neg.email ||= (ld.email ?? "").replace("mailto:", "") || null;
    if (!neg.direccion) {
      const [d, cp] = direccionJsonld(ld);
      neg.direccion = d;
      neg.codigo_postal ||= cp;
    }
    neg.horario ||= horarioJsonld(ld);
    neg.rango_precio ||= ld.priceRange ?? null;
    neg.cocina ||= ([] as string[]).concat(ld.servesCuisine ?? []).join(", ") || null;
    const menu = ld.hasMenu ?? ld.menu;
    neg.menu_url ||= typeof menu === "string" ? menu : menu?.url ?? null;
    if (neg.latitud == null && ld.geo?.latitude) {
      neg.latitud = Number(ld.geo.latitude);
      neg.longitud = Number(ld.geo.longitude);
    }
    links = ([] as string[]).concat(ld.sameAs ?? []).concat(links);
  }
  for (const [red, u] of Object.entries(redesSociales(links))) if (!(neg as any)[red]) (neg as any)[red] = u;
  neg.telefono ||= normalizarTelefono(telefonoDeLinks(links));
  neg.email ||= emailDeLinks(links);

  const candidatas = [...imagenesJsonld(ld), meta($, "og:image", "og:image:url", "twitter:image")].filter(Boolean) as string[];
  for (const img of candidatas) {
    if (neg.fotos.length >= maxFotos) break;
    const abs = new URL(img, url).toString();
    if (neg.fotos.some((f) => f.url === abs)) continue;
    neg.fotos.push({ url: abs, fuente: "sitio_web", atribucion: neg.nombre, atribucion_url: url, licencia: "Del negocio (pedir permiso)", puede_guardarse: false, nota: NOTA });
  }
  return neg;
}

export async function enriquecer(neg: Negocio): Promise<Negocio> {
  if (!neg.sitio_web) return neg;
  const url = /^https?:/i.test(neg.sitio_web) ? neg.sitio_web : `https://${neg.sitio_web}`;
  try {
    const r = await traer(url);
    if (!r.ok || !(r.headers.get("content-type") ?? "html").includes("html")) {
      neg.avisos.push(`La web respondió ${r.status}`);
      return neg;
    }
    return aplicarHtml(neg, await r.text(), r.url || url);
  } catch (e: any) {
    neg.avisos.push(`No se pudo leer la web: ${e?.message ?? "error"}`);
    return neg;
  }
}
