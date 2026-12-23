// Pure helpers and official Meta Graph API client. No third-party publisher.
export type Source = { title: string; url: string; name: string; description: string; date: string; region: 'PR' | 'World' };
export type Draft = { title: string; summary: string; body: string; topic: string; sources: Source[]; sensitive: boolean; manualInstagram?: { caption: string; credit: string }; imageCredit?: string; editorialExpires?: string };
export const HANDLE = 'pichea.pr';
export const MEDIA_NOT_AVAILABLE = 'Meta rechazó la solicitud (HTTP 400, código 9007).';
export function canRecoverMedia(j: {state:string;ig_container_id:string|null;ig_post_id:string|null;last_error:string|null}) {
  return j.state==='needs_review' && !j.ig_post_id && /^\d{1,30}$/.test(j.ig_container_id || '') && j.last_error===MEDIA_NOT_AVAILABLE;
}
export const TOPIC_IDS = ['puerto-rico','internacionales','negocios','tecnologia','entretenimiento','deportes','gobierno','eventos','clima','turismo','gastronomia','comunidad'] as const;
export function canonical(raw: string): string | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' || u.username || u.password || u.port) return null;
    u.hash = '';
    for (const k of [...u.searchParams.keys()]) if (/^(utm_|fbclid|gclid)/i.test(k)) u.searchParams.delete(k);
    return u.toString();
  } catch { return null; }
}
export function recent(date: string, now = Date.now()) {
  const t = Date.parse(date);
  return Number.isFinite(t) && t <= now + 3600000 && t >= now - 48 * 3600000;
}
export function words(v: string) {
  return v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(w => w.length > 3);
}
export function similar(a: string, b: string) {
  const x = new Set(words(a)), y = new Set(words(b));
  const union = new Set([...x, ...y]).size;
  return union > 0 && [...x].filter(w => y.has(w)).length / union >= 0.55;
}
function domain(s: Source) { return new URL(s.url).hostname.replace(/^www\./, ''); }
export function corroborated(d: Draft) {
  return !d.manualInstagram && !d.sensitive && new Set(d.sources.map(domain)).size >= 2 && d.sources.slice(1).some(s => similar(d.sources[0].title, s.title));
}
export function parseDraft(value: unknown, candidates: Source[]): Draft | null {
  if (!value || typeof value !== 'object') return null;
  const r = value as Record<string, unknown>;
  if (typeof r.title !== 'string' || typeof r.summary !== 'string' || typeof r.body !== 'string' || typeof r.topic !== 'string' || !Array.isArray(r.sources)) return null;
  const title = r.title.trim(), summary = r.summary.trim(), body = r.body.trim();
  if (title.length < 12 || title.length > 110 || summary.length < 35 || summary.length > 500 || body.length < 70 || body.length > 2800 || !TOPIC_IDS.includes(r.topic as typeof TOPIC_IDS[number])) return null;
  const sources = [...new Set(r.sources.filter((i): i is number => Number.isInteger(i) && i >= 0 && i < candidates.length))].slice(0, 3).map(i => candidates[i]);
  if (!sources.length || sources.some(s => !canonical(s.url) || !recent(s.date))) return null;
  // Require original wording, even for headings.
  if (sources.some(s => title.toLowerCase() === s.title.toLowerCase() || (s.description.length > 80 && (body.includes(s.description) || summary.includes(s.description))))) return null;
  return { title, summary, body, topic: r.topic, sources, sensitive: r.sensitive !== false };
}
export function manualInstagram(caption: string, credit: string): NonNullable<Draft['manualInstagram']> {
  const text = caption.trim(), photoCredit = credit.trim();
  if (!text || text.length > 1800 || !photoCredit || photoCredit.length > 200 || /[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(text) || /[\x00-\x1F]/.test(photoCredit)) {
    throw new Error('Añade un texto de hasta 1800 caracteres y crédito de foto de hasta 200 en una línea.');
  }
  return {caption: text, credit: photoCredit};
}
export function caption(d: Draft, slug: string) {
  if (d.manualInstagram) return d.manualInstagram.caption + '\n\nFoto: ' + d.manualInstagram.credit;
  return [`PICHEA NOTICIAS | ${d.topic.replaceAll('-', ' ').toUpperCase()}`, d.title, d.summary, `Fuentes: ${d.sources.map(s => s.name).join(' / ')}`, 'Ilustración editorial generada con IA (no es una fotografía del suceso).', `Lee más: https://picheapp.com/noticias/${encodeURIComponent(slug)}`, '#PicheaNoticias #PuertoRico'].join('\n\n').slice(0, 2200);
}
export type Fetcher = typeof fetch;
export class MetaClient {
  private token: string;
  private account: string;
  private fetcher: Fetcher;
  private pause: (ms: number) => Promise<void>;
  constructor(token: string, account: string, fetcher: Fetcher = fetch, pause = (ms: number) => new Promise<void>(r => setTimeout(r, ms))) {
    this.token = token; this.account = account; this.fetcher = fetcher; this.pause = pause;
    if (!token || !/^\d+$/.test(account)) throw new Error('Configura el token y el ID de Instagram en el servidor.');
  }
  private async call(path: string, params: Record<string,string> = {}, method = 'GET'): Promise<Record<string, any>> {
    const url = new URL('https://graph.facebook.com/v27.0/' + path);
    if (method === 'GET') for (const [k,v] of Object.entries(params)) url.searchParams.set(k,v);
    const response = await this.fetcher(url, { method, headers: { Authorization: 'Bearer ' + this.token, ...(method === 'POST' ? {'Content-Type':'application/x-www-form-urlencoded'} : {}) }, body: method === 'POST' ? new URLSearchParams(params) : undefined, signal: AbortSignal.timeout(20000), cache: 'no-store', redirect: 'error' });
    const data = await response.json() as Record<string, any>;
    if (!response.ok || data.error) throw new Error('Meta rechazó la solicitud (HTTP ' + response.status + ', código ' + (Number(data.error?.code) || 0) + ').');
    return data;
  }
  async verify() {
    // The registered app uses Meta Unified Login and a business integration token.
    const data = await this.call(this.account, {fields: 'id,username'});
    if (String(data.id) !== this.account || String(data.username).toLowerCase() !== HANDLE) throw new Error('La cuenta autorizada no es @' + HANDLE);
    return {id: this.account, username: HANDLE};
  }
  async media(id:string) {
    if(!/^\d{1,30}$/.test(id))throw new Error('Falta un ID de publicación confirmado.');
    await this.verify();
    const data=await this.call(id,{fields:'id,permalink'});
    if(String(data.id)!==id)throw new Error('Meta no confirmó el ID de la publicación.');
    return data.permalink as unknown;
  }
  async publishExistingContainer(container: string) {
    if (!/^\d{1,30}$/.test(container)) throw new Error('No hay un contenedor válido para recuperar.');
    await this.verify();
    const data = await this.call(container, {fields:'id,status_code'});
    if (String(data.id)!==container) throw new Error('Meta no confirmó el contenedor original.');
    const status = String(data.status_code);
    if (status !== 'FINISHED') {
      const known = ['PUBLISHED','ERROR','EXPIRED','IN_PROGRESS'].includes(status) ? status : 'UNKNOWN';
      throw new Error('No se reenvió: Meta informa '+known+'.');
    }
    const sent = await this.call(this.account+'/media_publish', {creation_id:container}, 'POST');
    if (!/^\d{1,30}$/.test(String(sent.id))) throw new Error('Meta no devolvió un ID de publicación; revisa el perfil antes de hacer otro intento.');
    return String(sent.id);
  }
  async publish(image: string, text: string, saveContainer: (id: string) => Promise<void>) {
    await this.verify();
    if (!canonical(image)) throw new Error('La imagen debe tener URL HTTPS.');
    const q = await this.call(this.account + '/content_publishing_limit', {fields:'quota_usage,config'});
    const usage = q.data?.[0]?.quota_usage, total = q.data?.[0]?.config?.quota_total;
    if (!Number.isFinite(usage) || !Number.isFinite(total) || usage >= total) throw new Error('No se pudo confirmar cuota de publicaciones disponible.');
    const container = await this.call(this.account + '/media', {image_url:image, caption:text}, 'POST');
    if (!/^\d+$/.test(String(container.id))) throw new Error('Meta no devolvió un contenedor válido.');
    await saveContainer(String(container.id));
    for (let i = 0; i < 10; i++) {
      const status = await this.call(String(container.id), {fields:'status_code'});
      if (status.status_code === 'FINISHED') {
        const published = await this.call(this.account + '/media_publish', {creation_id:String(container.id)}, 'POST');
        if (!/^\d+$/.test(String(published.id))) throw new Error('Resultado de publicación no confirmado; revisar Instagram antes de reintentar.');
        return String(published.id);
      }
      if (['ERROR','EXPIRED','PUBLISHED'].includes(status.status_code)) throw new Error('Estado del contenedor: ' + status.status_code + '. Revisar en Meta.');
      await this.pause(3000);
    }
    throw new Error('Meta no confirmó que el contenedor esté listo.');
  }
}
