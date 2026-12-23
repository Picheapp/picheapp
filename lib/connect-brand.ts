// Colores e imágenes de la marca propia. Sin dependencias: lo usan el servidor y el editor.
export type Brand = { color: string; logo_bg: string | null; strip_mode: 'logo' | 'photo'; logo_path: string | null; photo_path: string | null };
export const LOGO_MAX = 600_000, PHOTO_MAX = 600_000;
const hex = /^#[0-9a-f]{6}$/;
export const cleanColor = (v: unknown) => typeof v === 'string' && hex.test(v.toLowerCase()) ? v.toLowerCase() : null;
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const cssRgb = (h: string) => 'rgb(' + rgb(h).join(', ') + ')';
export function luminance(h: string) {
  const [r, g, b] = rgb(h).map(n => { const v = n / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  return .2126 * r + .7152 * g + .0722 * b;
}
export const mix = (h: string, to: number, k: number) => '#' + rgb(h).map(n => Math.round(n * (1 - k) + to * k).toString(16).padStart(2, '0')).join('');
export function palette(color: string, logoBg: string | null = null) {
  const l = luminance(color), white = 1.05 / (l + .05) >= (l + .05) / .05;
  return { bg: color, fg: white ? '#ffffff' : '#000000', label: white ? mix(color, 255, .82) : mix(color, 0, .78),
    // Un logo con fondo sólido lleva la franja lisa, para que no se vea el recuadro.
    end: logoBg === color ? color : white ? mix(color, 255, .2) : mix(color, 0, .12) };
}
export function nameSize(name: string) {
  const longest = Math.max(...name.split(/\s+/).map(w => w.length));
  return name.length > 34 || longest > 14 ? 20 : name.length > 18 || longest > 10 ? 26 : 35;
}
// Lee tipo y medidas de los primeros bytes: el tipo que declara el navegador no se cree.
export function imageInfo(b: Uint8Array): { type: 'image/png' | 'image/jpeg'; width: number; height: number } | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let r: { type: 'image/png' | 'image/jpeg'; width: number; height: number } | null = null;
  if (b.length > 24 && v.getUint32(0) === 0x89504e47 && v.getUint32(4) === 0x0d0a1a0a) r = { type: 'image/png', width: v.getUint32(16), height: v.getUint32(20) };
  else if (b.length > 4 && v.getUint16(0) === 0xffd8) {
    for (let i = 2; i + 9 < b.length && b[i] === 0xff;) {
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) { r = { type: 'image/jpeg', width: v.getUint16(i + 7), height: v.getUint16(i + 5) }; break; }
      i += 2 + v.getUint16(i + 2);
    }
  }
  return r && r.width > 0 && r.height > 0 && r.width <= 2000 && r.height <= 2000 ? r : null;
}
