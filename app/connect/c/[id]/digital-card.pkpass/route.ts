import { cardLinks, findManagedWalletCard } from '@/lib/connect-server';
import { bookingButton } from '@/lib/connect-booking';
import { loadImage, walletBrand } from '@/lib/connect-brand-server';
import { readProfile } from '@/lib/connect-profile-server';
import { makeDigitalPass, walletSigning } from '@/lib/digital-wallet';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
const baseHeaders = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
export async function GET(_request: Request, { params }: { params: Promise<{id: string}> }) {
  const signing = walletSigning();
  if (!signing) return new Response(null, { status: 404, headers: baseHeaders });
  const card = await findManagedWalletCard((await params).id).catch(() => null);
  if (!card) return new Response(null, { status: 404, headers: baseHeaders });
  try {
    const [brand, booking, p] = await Promise.all([walletBrand(card.listing_id), bookingButton(card.listing_id, cardLinks(card).profile), readProfile(card)]);
    const face = p.data.wallet.face ? await loadImage(p.avatar_path).catch(() => null) : null;
    const pass = await makeDigitalPass(card, cardLinks(card), signing, brand, booking, face, p.data.wallet.logo);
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
