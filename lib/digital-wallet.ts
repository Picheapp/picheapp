import 'server-only';
import { createPrivateKey, X509Certificate } from 'node:crypto';
import type { PublicCard } from '@/lib/connect-server';

const icons = ["iVBORw0KGgoAAAANSUhEUgAAAB0AAAAdCAYAAABWk2cPAAAAQ0lEQVR4nGMQNF/wn96YYdTSUUvpYikpYORYSqwDhoallKobtXTwxemgs5SQWUPLUmINHrV01NKBt5QWeNTSUUupggH9IXRtZwv1cwAAAABJRU5ErkJggg==","iVBORw0KGgoAAAANSUhEUgAAADoAAAA6CAYAAADhu0ooAAAAdUlEQVR4nO3QwQ2AMAwEwbRANbRLp9ACkg2Ey1ja/43Hth/nCo2vB4CCgoKCJgaaFmhaZehTBwoKOje0+wGgoKA9w0BBQUFBK8O6DxQUdA5odRcoKOg9aPdgUFBQUFBQUFBQ0Legfwk0LdC0QNMCTQs0rWWgF6Lj0cAojOHPAAAAAElFTkSuQmCC","iVBORw0KGgoAAAANSUhEUgAAAFcAAABXCAYAAABxyNlsAAAA20lEQVR4nO3cwQ3CQBAEQadANKRLppAD0ujcUCP1e88VgK/H8/XWpuv0A345uHCbwYXbDC7cZnDhNoMLtxlcuM3gwm0GF26zOe4dBnc4uMPBHQ7ucHCHg3t4cIeDOxzc4eAOB3e4v8Ct34ULt3kXLtzmXbhwm3fhwm3evTXuqcEdDu5wcIeDOxzc4eB+ufU3woW7Gdzh4A4Hdzi4hyHgxoILtxlcuM3gwm0GF24zuHCbwYXbDC7cZnDhNvOPG7jN4MJtBhduM7hwm8GF2wwu3GZw4TaDC7cZXLjNPtTCGAk6gr8fAAAAAElFTkSuQmCC"];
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

export async function makeDigitalPass(card: PublicCard, profile: string, signing: NonNullable<ReturnType<typeof walletSigning>>) {
  const { PKPass } = await import('passkit-generator');
  const [icon, icon2, icon3] = icons.map(v => Buffer.from(v, 'base64'));
  const pass = new PKPass({
    'icon.png': icon, 'icon@2x.png': icon2, 'icon@3x.png': icon3,
    'pass.json': Buffer.from(JSON.stringify({ formatVersion: 1, generic: {} })),
  }, signing.certificates, {
    passTypeIdentifier: signing.passTypeIdentifier, teamIdentifier: signing.teamIdentifier,
    serialNumber: card.id, organizationName: 'Pichea', description: 'Tarjeta digital de ' + card.name,
    logoText: 'Pichea Digital Card', backgroundColor: 'rgb(13, 29, 65)',
    foregroundColor: 'rgb(255, 255, 255)', labelColor: 'rgb(163, 200, 255)',
    sharingProhibited: false,
  });
  pass.type = 'generic';
  pass.primaryFields.push({ key: 'name', label: 'CONTACTO', value: card.name });
  pass.secondaryFields.push({ key: 'company', label: 'NEGOCIO', value: card.company });
  if (card.job_title) pass.auxiliaryFields.push({ key: 'role', label: 'PUESTO', value: card.job_title });
  pass.backFields.push({ key: 'profile', label: 'Tarjeta digital actualizada', value: profile });
  pass.setBarcodes(profile);
  return pass.getAsBuffer();
}
