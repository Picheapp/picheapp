import * as cheerio from "cheerio";

const REDES: Record<string, RegExp> = {
  facebook: /^https?:\/\/(www\.|m\.|web\.)?facebook\.com\/(?!sharer|share\.php|plugins|dialog|tr\b)/i,
  instagram: /^https?:\/\/(www\.)?instagram\.com\/(?!p\/|reel\/|explore\/)[A-Za-z0-9_.]+/i,
  tiktok: /^https?:\/\/(www\.)?tiktok\.com\/@/i,
  youtube: /^https?:\/\/(www\.)?youtube\.com\/(@|c\/|channel\/|user\/)/i,
  whatsapp: /^https?:\/\/(wa\.me|api\.whatsapp\.com|wa\.link)\//i,
};

const TIPOS = new Set([
  "LocalBusiness", "Restaurant", "FoodEstablishment", "BarOrPub", "CafeOrCoffeeShop", "Bakery", "FastFoodRestaurant",
  "Store", "HealthAndBeautyBusiness", "BeautySalon", "HairSalon", "AutomotiveBusiness", "AutoRepair", "MedicalBusiness",
  "Dentist", "MedicalClinic", "Physician", "LodgingBusiness", "Hotel", "ProfessionalService",
  "HomeAndConstructionBusiness", "Plumber", "Electrician", "SportsActivityLocation", "ExerciseGym", "Organization",
]);

export const cargar = (html: string) => cheerio.load(html);

function* planos(o: any): Generator<any> {
  if (Array.isArray(o)) for (const x of o) yield* planos(x);
  else if (o && typeof o === "object") {
    if (o["@graph"]) yield* planos(o["@graph"]);
    yield o;
  }
}

export function jsonldNegocio($: cheerio.CheerioAPI): any | null {
  for (const el of $('script[type="application/ld+json"]').toArray()) {
    try {
      for (const o of planos(JSON.parse($(el).text()))) {
        const t = ([] as string[]).concat(o["@type"] ?? []);
        if (t.some((x) => TIPOS.has(x))) return o;
      }
    } catch {
      /* JSON roto: se ignora */
    }
  }
  return null;
}

export function horarioJsonld(o: any): string | null {
  if (o.openingHours) return ([] as string[]).concat(o.openingHours).join("; ");
  const spec = ([] as any[]).concat(o.openingHoursSpecification ?? []);
  const partes = spec.map((e) => {
    const dias = ([] as string[]).concat(e.dayOfWeek ?? []).map((d) => String(d).split("/").pop()!.slice(0, 3)).join(",");
    return `${dias} ${e.opens ?? ""}-${e.closes ?? ""}`.trim();
  });
  return partes.join("; ") || null;
}

export function direccionJsonld(o: any): [string | null, string | null] {
  const a = o.address;
  if (typeof a === "string") return [a, null];
  if (a && typeof a === "object") {
    const d = [a.streetAddress, a.addressLocality, a.addressRegion].filter(Boolean).join(", ");
    return [d || null, a.postalCode ?? null];
  }
  return [null, null];
}

export function imagenesJsonld(o: any): string[] {
  const out: string[] = [];
  for (const k of ["image", "logo", "photo"]) {
    for (const x of ([] as any[]).concat(o?.[k] ?? [])) {
      if (typeof x === "string") out.push(x);
      else if (x && (x.url || x.contentUrl)) out.push(x.url || x.contentUrl);
    }
  }
  return out;
}

export function meta($: cheerio.CheerioAPI, ...nombres: string[]): string | null {
  for (const n of nombres) {
    const v = $(`meta[property="${n}"]`).attr("content") || $(`meta[name="${n}"]`).attr("content");
    if (v) return v.trim();
  }
  return null;
}

export function enlaces($: cheerio.CheerioAPI, base: string): string[] {
  return $("a[href]")
    .toArray()
    .map((a) => {
      try {
        return new URL(($(a).attr("href") || "").trim(), base).toString();
      } catch {
        return "";
      }
    })
    .filter(Boolean);
}

export function redesSociales(links: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const u of links)
    for (const [red, rx] of Object.entries(REDES))
      if (!out[red] && rx.test(u)) out[red] = red === "whatsapp" ? u : u.split("?")[0];
  return out;
}

export const telefonoDeLinks = (l: string[]) => l.find((u) => u.toLowerCase().startsWith("tel:"))?.slice(4) ?? null;
export const emailDeLinks = (l: string[]) => l.find((u) => u.toLowerCase().startsWith("mailto:"))?.slice(7).split("?")[0] || null;

export function coordenadasGoogleMaps(url: string): { lat: number | null; lng: number | null; placeId: string | null } {
  const u = new URL(url);
  const q = u.searchParams.get("query") ?? "";
  const m = q.match(/^\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/) || url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  return { lat: m ? Number(m[1]) : null, lng: m ? Number(m[2]) : null, placeId: u.searchParams.get("query_place_id") };
}
