import 'server-only';
import { createPrivateKey, X509Certificate } from 'node:crypto';
import { safeLinks, type PublicCard } from '@/lib/connect-server';
import { walletImages } from '@/lib/wallet-images';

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

export async function makeDigitalPass(card: PublicCard, links: PassLinks, signing: NonNullable<ReturnType<typeof walletSigning>>) {
  const { PKPass } = await import('passkit-generator');
  const pass = new PKPass({
    ...Object.fromEntries(Object.entries(walletImages).map(([name, data]) => [name, Buffer.from(data, 'base64')])),
    'pass.json': Buffer.from(JSON.stringify({ formatVersion: 1, generic: {} })),
  }, signing.certificates, {
    passTypeIdentifier: signing.passTypeIdentifier, teamIdentifier: signing.teamIdentifier,
    serialNumber: card.id, organizationName: 'Pichea', description: 'Tarjeta digital de ' + card.name,
    logoText: 'Pichea', backgroundColor: 'rgb(0, 0, 0)',
    foregroundColor: 'rgb(255, 255, 255)', labelColor: 'rgb(0, 174, 255)',
    sharingProhibited: false,
  });
  pass.type = 'generic';
  pass.primaryFields.push({ key: 'name', label: card.job_title || 'CONTACTO', value: card.name });
  pass.secondaryFields.push({ key: 'company', label: 'NEGOCIO', value: card.company });
  if (card.work_phone) pass.auxiliaryFields.push({ key: 'phone', label: 'TELÉFONO', value: card.work_phone });
  if (card.work_email) pass.auxiliaryFields.push({ key: 'email', label: 'EMAIL', value: card.work_email });
  // Reverso: iPhone convierte teléfonos, emails y enlaces en botones que se pueden tocar.
  const back: [string, string, string | null][] = [
    ['profile', 'Tarjeta digital', links.profile],
    ['back-phone', 'Teléfono', card.work_phone],
    ['back-whatsapp', 'WhatsApp', card.work_whatsapp && 'https://wa.me/' + card.work_whatsapp.replace(/\D/g, '')],
    ['back-email', 'Email', card.work_email],
    ...safeLinks(card.quick_links).map((l, i): [string, string, string] => ['link-' + i, l.label, l.href]),
  ];
  for (const [key, label, value] of back) if (value) pass.backFields.push({ key, label, value });
  // El QR usa el enlace fijo de la tarjeta: sigue abriendo aunque cambie el nombre en el enlace público.
  pass.setBarcodes({ format: 'PKBarcodeFormatQR', message: links.qr, messageEncoding: 'iso-8859-1' });
  return pass.getAsBuffer();
}
