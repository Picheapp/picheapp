import { lookup } from 'node:dns/promises';
import { request } from 'node:https';
import { BlockList } from 'node:net';
import { cargar, jsonldNegocio, meta } from '@/lib/buscador/html';
import { nuevoNegocio, type Negocio } from '@/lib/buscador/tipos';
import { aplicarHtml } from '@/lib/buscador/sitioWeb';
import { urlOficial } from './reglas';

const bot = 'PicheaDirectoryBot/1.0';
const blocked = new BlockList();
for (const [address, size] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24],
  ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3],
] as const) blocked.addSubnet(address, size, 'ipv4');

async function descargar(u: URL, signal: AbortSignal, max: number) {
  const addrs = await lookup(u.hostname, { all: true, family: 4 });
  if (!addrs.length || addrs.some((a) => blocked.check(a.address, 'ipv4'))) throw new Error('El sitio no está en una red pública.');
  signal.throwIfAborted();
  return new Promise<{ status: number; contentType: string; location: string; text: string }>((resolve, reject) => {
    // Conecta a la IP que se verificó, pero valida TLS contra el dominio solicitado.
    const req = request({ hostname: addrs[0].address, servername: u.hostname, port: 443, path: u.pathname + u.search,
      agent: false, signal, headers: { Host: u.host, 'User-Agent': bot, 'Accept-Language': 'es-PR,es;q=0.9,en;q=0.6', 'Accept-Encoding': 'identity' } },
    (res) => {
      const chunks: Buffer[] = []; let size = 0;
      res.on('data', (chunk: Buffer) => {
        size += chunk.length;
        if (size > max) req.destroy(new Error('El documento excede el tamaño permitido.'));
        else chunks.push(chunk);
      });
      res.on('error', reject);
      res.on('end', () => resolve({ status: res.statusCode ?? 0, contentType: res.headers['content-type'] ?? '',
        location: res.headers.location ?? '', text: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    req.end();
  });
}

function revisarRobots(text: string, ruta: string) {
  // Deliberadamente conservador: un Disallow en un grupo aplicable prevalece.
  let agentes: string[] = [];
  let tieneReglas = false;
  for (const linea of text.split(/\r?\n/)) {
    const match = linea.split('#')[0].match(/^\s*(user-agent|disallow|allow)\s*:\s*(.*?)\s*$/i);
    if (!match) continue;
    const [, clave, valor] = match;
    if (clave.toLowerCase() === 'user-agent') {
      if (tieneReglas) agentes = [];
      tieneReglas = false;
      agentes.push(valor.toLowerCase());
    } else {
      tieneReglas = true;
      if (clave.toLowerCase() === 'disallow' && valor && agentes.some((a) => a === '*' || a === 'picheadirectorybot')) {
        const prefijo = valor.split('*')[0].replace(/\$$/, '');
        if (!prefijo || ruta.startsWith(prefijo)) throw new Error('El sitio no permite leer esta página automáticamente.');
      }
    }
  }
}

export async function leerWebOficial(raw: unknown, categoria: string, pueblo: string): Promise<Negocio> {
  return (await leerWebOficialVerificada(raw, categoria, pueblo)).negocio;
}

export async function leerWebOficialVerificada(raw: unknown, categoria: string, pueblo: string, aceptar?: (url:URL) => boolean) {
  let u = urlOficial(raw);
  if (!u || (aceptar && !aceptar(u))) throw new Error('Usa un enlace HTTPS del sitio oficial del negocio.');
  const señal = AbortSignal.timeout(11000);
  for (let i = 0; i <= 2; i++) {
    const robots = await descargar(new URL('/robots.txt', u), señal, 256_000);
    if (robots.status >= 200 && robots.status < 300 && !robots.contentType.includes('html')) revisarRobots(robots.text, u.pathname + u.search);
    else if (robots.status !== 404 && robots.status !== 410) throw new Error('No se pudo confirmar que el sitio permite la lectura automática.');
    const page = await descargar(u, señal, 1_200_000);
    if (page.status >= 300 && page.status < 400 && page.location) {
      u = urlOficial(new URL(page.location, u).href);
      if (!u || (aceptar && !aceptar(u))) throw new Error('La redirección no lleva a un sitio público admitido.');
      continue;
    }
    if (page.status !== 200 || !/html/i.test(page.contentType)) throw new Error('El sitio no devolvió una página que se pueda leer.');
    const $ = cargar(page.text);
    const ld = jsonldNegocio($);
    const nombre = (typeof ld?.name === 'string' ? ld.name : meta($, 'og:site_name'))?.trim();
    if (!nombre) throw new Error('El sitio no identifica claramente el negocio. Prueba con su página de contacto.');
    const anunciado = typeof ld?.address?.addressLocality === 'string' ? ld.address.addressLocality.trim() : '';
    const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();
    if (anunciado && norm(anunciado) !== norm(pueblo)) throw new Error('El municipio publicado en el sitio no coincide con el de la búsqueda.');
    const neg = nuevoNegocio(nombre.slice(0, 120), categoria, pueblo);
    neg.sitio_web = u.href;
    aplicarHtml(neg, page.text, u.href, 0);
    neg.tipo = typeof ld?.['@type'] === 'string' ? ld['@type'] : null;
    if (typeof neg.latitud !== 'number' || typeof neg.longitud !== 'number' ||
        !(neg.latitud >= 17.8 && neg.latitud <= 18.6 && neg.longitud >= -68 && neg.longitud <= -65)) {
      neg.latitud = null; neg.longitud = null;
    } else {
      neg.coordenadas_fuente = 'web_oficial';
    }
    if (!anunciado) neg.avisos.push('Municipio elegido en el formulario; verifica la ubicación antes de publicar.');
    $('script,style,nav,footer,header,form,noscript,iframe').remove();
    neg.texto_web = ($('main').length ? $('main').text() : $('body').text()).replace(/\s+/g, ' ').trim().slice(0, 3600);
    return { negocio:neg, municipioVerificado:Boolean(anunciado) };
  }
  throw new Error('El sitio tiene demasiadas redirecciones.');
}
