import 'server-only';
import { createPrivateKey, X509Certificate } from 'node:crypto';
import { safeLinks, type PublicCard } from '@/lib/connect-server';
import { walletImages } from '@/lib/wallet-images';
import { brandIcon, brandLogo, walletStrip } from '@/lib/wallet-strip';
import { cssRgb, palette } from '@/lib/connect-brand';
import type { BookingButton } from '@/lib/connect-booking';
import type { BrandImage, WalletBrand } from '@/lib/connect-brand-server';

const readPem = (name: string) => Buffer.from(process.env[name] || '', 'base64').toString('utf8').trim();
let cached: ReturnType<typeof parseSigning> | undefined;

function parseSigning() {
  if (process.env.PICHEA_WALLET_ENABLED !== '1') return null;
  const passTypeIdentifier = process.env.PICHEA_WALLET_PASS_TYPE_ID || '';
  const teamIdentifier = process.env.PICHEA_WALLET_TEAM_ID || '';
  if (!/^pass\.[a-z0-9.-]+$/i.test(passTypeIdentifier) || !/^[A-Z0-9]{10}$/.test(teamIdentifier)) return null;
  try {
    const signerCert = readPem('PICHEA_WALLET_CERT_B64');
    const signerKey = readPem('PICHEA_WALLET_KEY_B64');
    const wwdr = readPem('PICHEA_WALLET_WWDR_B64');
    const signerKeyPassphrase = process.env.PICHEA_WALLET_KEY_PASSPHRASE;
    const cert = new X509Certificate(signerCert), ca = new X509Certificate(wwdr);
    const key = createPrivateKey({ key: signerKey, passphrase: signerKeyPassphrase });
    const now = Date.now();
    const good = (item: X509Certificate) => Date.parse(item.validFrom) <= now && now < Date.parse(item.validTo);
    const subject = cert.subject.split('\n');
    if (!good(cert) || !good(ca) || !ca.ca || !cert.checkIssued(ca) || !cert.verify(ca.publicKey) ||
      !cert.checkPrivateKey(key) || !subject.includes('UID=' + passTypeIdentifier) ||
      !subject.includes('OU=' + teamIdentifier) || !/Apple Worldwide Developer Relations/i.test(ca.subject)) return null;
    return { passTypeIdentifier, teamIdentifier, certificates: { signerCert, signerKey, wwdr, signerKeyPassphrase },
      expires: Math.min(Date.parse(cert.validTo), Date.parse(ca.validTo)) };
  } catch {
    return null;
  }
}

export function walletSigning() {
  if (cached === undefined) cached = parseSigning();
  return cached && Date.now() < cached.expires ? cached : null;
}

type PassLinks = { profile: string; qr: string };
// Comillas simples en el HTML: el archivo de traducciones de Wallet usa comillas dobles y no las escapa.
const plain = (v: string) => v.replace(/["\\\r\n]/g, ' ').trim();
const esc = (v: string) => plain(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/'/g, '&#39;');
const anchor = (href: string, text: string) => "<a href='" + esc(href) + "'>" + esc(text) + '</a>';
const english: Record<string, string> = { 'NEGOCIO': 'BUSINESS', 'CONTACTO': 'CONTACT', 'TELÉFONO': 'PHONE', 'Llamar': 'Call',
  'Escribir por WhatsApp': 'Message on WhatsApp', 'Enlace': 'Link', 'Tarjeta completa': 'Full card', 'Abrir en Pichea': 'Open in Pichea',
  'Citas': 'Appointments', 'Hecho con': 'Made with' };
const showPhone = (v: string) => v.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, '$1-$2-$3');

export async function makeDigitalPass(card: PublicCard, links: PassLinks, signing: NonNullable<ReturnType<typeof walletSigning>>, wanted: WalletBrand | null = null, booking: BookingButton | null = null, face: BrandImage | null = null, logo = true) {
  const { PKPass } = await import('passkit-generator');
  const longCompany = card.company.length > 20;
  const lines = { name: card.name, role: card.job_title, company: longCompany ? card.company : null };
  // Si la franja no se puede dibujar, el pase sale igual con el nombre como texto.
  let brand = wanted, own: Record<string, Buffer> = {};
  if (brand) try {
    const b = brand, made = await Promise.all([2, 3].flatMap(scale => [brandLogo(b, scale), brandIcon(b, scale), walletStrip(lines, scale, b, face, logo)]));
    own = { 'icon@2x.png': made[1], 'strip@2x.png': made[2], 'icon@3x.png': made[4], 'strip@3x.png': made[5], 'icon.png': made[1], ...(logo ? { 'logo@2x.png': made[0], 'logo@3x.png': made[3], 'logo.png': made[0] } : {}) };
  } catch (error) {
    console.error('Apple Wallet brand failed', error);
    brand = null;
    own = {};
  }
  const strips = brand ? [own['strip@2x.png'], own['strip@3x.png']] : await Promise.all([2, 3].map(scale => walletStrip(lines, scale, null, face))).catch(error => {
    console.error('Apple Wallet strip failed', error);
    return null;
  });
  const colors = brand && palette(brand.color, brand.logoBg);
  const pass = new PKPass({
    // Sin logo propio tampoco sale el de Pichea en su lugar.
    ...Object.fromEntries(Object.entries(walletImages).filter(([name]) => !brand || logo || !name.startsWith('logo')).map(([name, data]) => [name, Buffer.from(data, 'base64')])),
    ...(strips ? { 'strip@2x.png': strips[0], 'strip@3x.png': strips[1] } : {}), ...own,
    'pass.json': Buffer.from(JSON.stringify({ formatVersion: 1, storeCard: {} })),
  }, signing.certificates, {
    passTypeIdentifier: signing.passTypeIdentifier, teamIdentifier: signing.teamIdentifier,
    serialNumber: card.id, organizationName: 'Pichea',
    description: ['Tarjeta digital de ' + card.name, card.job_title, card.company].filter(Boolean).join(', '),
    ...(brand ? (longCompany && logo ? {} : { logoText: card.company }) : { logoText: 'Pichea' }),
    backgroundColor: colors ? cssRgb(colors.bg) : 'rgb(0, 0, 0)',
    foregroundColor: colors ? cssRgb(colors.fg) : 'rgb(255, 255, 255)', labelColor: colors ? cssRgb(colors.label) : 'rgb(127, 211, 255)',
    sharingProhibited: false,
  });
  pass.type = 'storeCard';
  if (!longCompany && !brand) pass.headerFields.push({ key: 'company', label: 'NEGOCIO', value: card.company });
  if (!strips) pass.primaryFields.push({ key: 'name', label: card.job_title || 'CONTACTO', value: card.name });
  if (card.work_phone) pass.secondaryFields.push({ key: 'phone', label: 'TELÉFONO', value: showPhone(card.work_phone) });
  if (card.work_email) pass.secondaryFields.push({ key: 'email', label: 'EMAIL', value: card.work_email,
    ...(card.work_phone ? { textAlignment: 'PKTextAlignmentRight' as const } : {}) });
  // Reverso (•••): enlaces que se tocan. Apple no permite botones propios al frente.
  const wa = card.work_whatsapp?.replace(/\D/g, '');
  const back: [string, string, string, string][] = [
    ...(booking ? [['back-booking', 'Citas', booking.es, booking.href] as [string, string, string, string]] : []),
    ...(card.work_phone ? [['back-phone', 'Llamar', showPhone(card.work_phone), 'tel:' + card.work_phone] as [string, string, string, string]] : []),
    ...(wa ? [['back-whatsapp', 'WhatsApp', 'Escribir por WhatsApp', 'https://wa.me/' + wa] as [string, string, string, string]] : []),
    ...(card.work_email ? [['back-email', 'Email', card.work_email, 'mailto:' + card.work_email] as [string, string, string, string]] : []),
    ...safeLinks(card.quick_links).map((l, i): [string, string, string, string] => ['link-' + i, 'Enlace', l.label, l.href]),
    ['profile', 'Tarjeta completa', 'Abrir en Pichea', links.profile],
  ];
  const en = { ...english };
  for (const [key, label, text, href] of back) {
    const bare = text === card.work_email || key === 'back-phone', value = plain(bare ? text : text + ': ' + href), link = anchor(href, text);
    pass.backFields.push({ key, label, value, attributedValue: link });
    const other = key === 'back-booking' ? booking!.en : english[text];
    if (other && !bare) { en[value] = plain(other + ': ' + href); en[link] = anchor(href, other); }
  }
  pass.localize('en', en);
  if (brand) pass.backFields.push({ key: 'by', label: 'Hecho con', value: 'Pichea' });
  // El QR usa el enlace fijo de la tarjeta: sigue abriendo aunque cambie el nombre en el enlace público.
  pass.setBarcodes({ format: 'PKBarcodeFormatQR', message: links.qr, messageEncoding: 'iso-8859-1' });
  return pass.getAsBuffer();
}
