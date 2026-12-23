import { cardLinks, findCard } from '@/lib/connect-server';
import { bookingButton } from '@/lib/connect-booking';
import { walletBrand } from '@/lib/connect-brand-server';
import { makeDigitalPass, walletSigning } from '@/lib/digital-wallet';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
const baseHeaders = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
export async function GET(_request: Request, { params }: { params: Promise<{id: string}> }) {
  const signing = walletSigning();
  if (!signing) return new Response(null, { status: 404, headers: baseHeaders });
  const card = await findCard(await params);
  if (!card) return new Response(null, { status: 404, headers: baseHeaders });
  try {
    const [brand, booking] = await Promise.all([walletBrand(card.listing_id), bookingButton(card.listing_id)]);
    const pass = await makeDigitalPass(card, cardLinks(card), signing, brand, booking);
    return new Response(Uint8Array.from(pass), { headers: {
      ...baseHeaders,
      'Content-Type': 'application/vnd.apple.pkpass',
      'Content-Disposition': 'attachment; filename="pichea-digital-card.pkpass"',
    } });
  } catch (error) {
    console.error('Apple Wallet pass failed', error);
    return new Response('El pase no está disponible en este momento.', { status: 503, headers: baseHeaders });
  }
}
