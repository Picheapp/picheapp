import { PKPass } from 'passkit-generator';
import { cardLinks, findCard } from '@/lib/connect-server';
import { hasWallet } from '@/lib/digital-wallet';
import { icons } from '@/lib/digital-icons';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await findCard(await params);
  if (!c || !hasWallet()) return new Response(null, { status: 404 });
  const e = process.env;
  try {
    const pass = new PKPass(
      Object.fromEntries(Object.entries(icons).map(([key, b]) => [key, Buffer.from(b, 'base64')])),
      {
        signerCert: Buffer.from(e.CARD_CERT_BASE64!, 'base64'),
        signerKey: Buffer.from(e.CARD_KEY_BASE64!, 'base64'),
        wwdr: Buffer.from(e.CARD_WWDR_BASE64!, 'base64'),
        signerKeyPassphrase: e.CARD_KEY_PASSWORD,
      },
      {
        formatVersion: 1,
        passTypeIdentifier: e.CARD_PASS_ID!,
        teamIdentifier: e.APPLE_TEAM_ID!,
        organizationName: 'Pichea',
        serialNumber: c.id,
        description: 'Digital Card · ' + c.company,
        logoText: 'Pichea · Digital Card',
        foregroundColor: 'rgb(255,255,255)',
        labelColor: 'rgb(206,220,255)',
        backgroundColor: 'rgb(19,32,78)',
      },
    );
    pass.type = 'generic';
    pass.primaryFields.push({ key: 'person', label: c.company, value: c.name });
    if (c.job_title) pass.secondaryFields.push({ key: 'job', label: 'PUESTO', value: c.job_title });
    pass.backFields.push({ key: 'web', label: 'Tarjeta actualizada', value: cardLinks(c).qr });
    pass.setBarcodes({
      format: 'PKBarcodeFormatQR',
      message: cardLinks(c).qr,
      messageEncoding: 'iso-8859-1',
    });
    return new Response(new Uint8Array(pass.getAsBuffer()), {
      headers: {
        'Content-Type': 'application/vnd.apple.pkpass',
        'Cache-Control': 'private, no-store',
        'Content-Disposition': 'attachment; filename="digital-card.pkpass"',
      },
    });
  } catch {
    return new Response('No se pudo firmar la tarjeta.', { status: 503 });
  }
}
