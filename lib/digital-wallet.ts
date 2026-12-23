import 'server-only';
import { createPrivateKey, X509Certificate } from 'node:crypto';
import { safeLinks, type PublicCard } from '@/lib/connect-server';
import { walletImages } from '@/lib/wallet-images';
import { walletStrip } from '@/lib/wallet-strip';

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
const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const showPhone = (v: string) => v.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, '$1-$2-$3');

export async function makeDigitalPass(card: PublicCard, links: PassLinks, signing: NonNullable<ReturnType<typeof walletSigning>>) {
  const { PKPass } = await import('passkit-generator');
  const longCompany = card.company.length > 20;
  const lines = { name: card.name, role: card.job_title, company: longCompany ? card.company : null };
  // Si la franja no se puede dibujar, el pase sale igual con el nombre como texto.
  const strips = await Promise.all([2, 3].map(scale => walletStrip(lines, scale))).catch(error => {
    console.error('Apple Wallet strip failed', error);
    return null;
  });
  const pass = new PKPass({
    ...Object.fromEntries(Object.entries(walletImages).map(([name, data]) => [name, Buffer.from(data, 'base64')])),
    ...(strips ? { 'strip@2x.png': strips[0], 'strip@3x.png': strips[1] } : {}),
    'pass.json': Buffer.from(JSON.stringify({ formatVersion: 1, storeCard: {} })),
  }, signing.certificates, {
    passTypeIdentifier: signing.passTypeIdentifier, teamIdentifier: signing.teamIdentifier,
    serialNumber: card.id, organizationName: 'Pichea',
    description: ['Tarjeta digital de ' + card.name, card.job_title, card.company].filter(Boolean).join(', '),
    logoText: 'Pichea', backgroundColor: 'rgb(0, 0, 0)',
    foregroundColor: 'rgb(255, 255, 255)', labelColor: 'rgb(127, 211, 255)',
    sharingProhibited: false,
  });
  pass.type = 'storeCard';
  if (!longCompany) pass.headerFields.push({ key: 'company', label: 'NEGOCIO', value: card.company });
  if (!strips) pass.primaryFields.push({ key: 'name', label: card.job_title || 'CONTACTO', value: card.name });
  if (card.work_phone) pass.secondaryFields.push({ key: 'phone', label: 'TELÉFONO', value: showPhone(card.work_phone) });
  if (card.work_email) pass.secondaryFields.push({ key: 'email', label: 'EMAIL', value: card.work_email,
    ...(card.work_phone ? { textAlignment: 'PKTextAlignmentRight' as const } : {}) });
  // Reverso (•••): enlaces que se tocan. Apple no permite botones propios al frente.
  const wa = card.work_whatsapp?.replace(/\D/g, '');
  const back: [string, string, string, string][] = [
    ...(card.work_phone ? [['back-phone', 'Llamar', showPhone(card.work_phone), 'tel:' + card.work_phone] as [string, string, string, string]] : []),
    ...(wa ? [['back-whatsapp', 'WhatsApp', 'Escribir por WhatsApp', 'https://wa.me/' + wa] as [string, string, string, string]] : []),
    ...(card.work_email ? [['back-email', 'Email', card.work_email, 'mailto:' + card.work_email] as [string, string, string, string]] : []),
    ...safeLinks(card.quick_links).map((l, i): [string, string, string, string] => ['link-' + i, 'Enlace', l.label, l.href]),
    ['profile', 'Tarjeta completa', 'Abrir en Pichea', links.profile],
  ];
  for (const [key, label, text, href] of back) {
    pass.backFields.push({ key, label, value: text === card.work_email || key === 'back-phone' ? text : text + ': ' + href,
      attributedValue: '<a href="' + esc(href) + '">' + esc(text) + '</a>' });
  }
  // El QR usa el enlace fijo de la tarjeta: sigue abriendo aunque cambie el nombre en el enlace público.
  pass.setBarcodes({ format: 'PKBarcodeFormatQR', message: links.qr, messageEncoding: 'iso-8859-1' });
  return pass.getAsBuffer();
}
