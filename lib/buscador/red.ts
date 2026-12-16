// Pedidos a otros sitios con buenos modales: respeta robots.txt y espera entre pedidos al mismo sitio.
const AGENTE = process.env.BUSCADOR_AGENTE || "DirectorioPRBot/0.1";
const PAUSA_MS = Number(process.env.BUSCADOR_PAUSA_MS || 1500);
const ultimo = new Map<string, number>();
const robots = new Map<string, string[]>(); // host -> rutas prohibidas para "*"

function reglasRobots(texto: string): string[] {
  const prohibidas: string[] = [];
  let paraTodos = false;
  for (const linea of texto.split(/\r?\n/)) {
    const [k, ...resto] = linea.split("#")[0].split(":");
    const v = resto.join(":").trim();
    const clave = k.trim().toLowerCase();
    if (clave === "user-agent") paraTodos = v === "*";
    else if (clave === "disallow" && paraTodos && v) prohibidas.push(v);
  }
  return prohibidas;
}

async function esperar(host: string) {
  const falta = PAUSA_MS - (Date.now() - (ultimo.get(host) ?? 0));
  if (falta > 0) await new Promise((r) => setTimeout(r, falta));
  ultimo.set(host, Date.now());
}

export async function permitido(url: string): Promise<boolean> {
  const u = new URL(url);
  if (!robots.has(u.host)) {
    let reglas: string[] = [];
    try {
      const r = await fetch(`${u.protocol}//${u.host}/robots.txt`, { headers: { "User-Agent": AGENTE }, signal: AbortSignal.timeout(10000) });
      if (r.ok) reglas = reglasRobots(await r.text());
    } catch {
      /* sin robots.txt = permitido */
    }
    robots.set(u.host, reglas);
  }
  const ruta = u.pathname + u.search;
  return !robots.get(u.host)!.some((p) => ruta.startsWith(p.replace(/\*.*$/, "")));
}

export async function traer(url: string, respetarRobots = true): Promise<Response> {
  if (!/^https?:\/\//i.test(url)) throw new Error("Dirección inválida");
  if (respetarRobots && !(await permitido(url))) throw new Error("robots.txt no permite leer esta página");
  await esperar(new URL(url).host);
  return fetch(url, {
    headers: { "User-Agent": AGENTE, "Accept-Language": "es-PR,es;q=0.9,en;q=0.6" },
    redirect: "follow",
    signal: AbortSignal.timeout(20000),
  });
}

export { reglasRobots };
