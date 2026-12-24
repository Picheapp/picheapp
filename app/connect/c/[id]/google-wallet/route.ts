import { bookingButton } from '@/lib/connect-booking';
import { brandUrl, readBrand } from '@/lib/connect-brand-server';
import { palette } from '@/lib/connect-brand';
import { formatPhone } from '@/lib/connect-card';
import { profileImage, readProfile } from '@/lib/connect-profile-server';
import { cardLinks, findManagedWalletCard, safeEmail } from '@/lib/connect-server';
import { googleWallet, saveLink } from '@/lib/google-wallet';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const headers = { 'Cache-Control': 'private, no-store' }, account = googleWallet(), card = account && await findManagedWalletCard((await params).id).catch(() => null);
  if (!account || !card) return new Response(null, { status: 404, headers });
  try {
    const links = cardLinks(card), [row, booking, p] = await Promise.all([readBrand(card.listing_id), bookingButton(card.listing_id, links.profile), readProfile(card)]), brand = row?.allowed ? row : null;
    const url = saveLink({
      id: card.id, name: card.name, role: card.job_title ?? card.department, company: card.company, color: palette(brand?.color ?? '#13264b', brand?.logo_bg).bg,
      logo: (p.data.wallet.logo && brand && brandUrl(brand.logo_path)) || (p.data.wallet.face && profileImage(p.avatar_path)) || 'https://picheapp.com/logo.png', hero: profileImage(p.cover_path), qr: links.qr, profile: links.profile,
      phone: card.work_phone && formatPhone(card.work_phone), whatsapp: card.work_whatsapp && formatPhone(card.work_whatsapp), email: card.work_email && safeEmail(card.work_email), booking,
    }, account);
    return new Response(null, { status: 302, headers: { ...headers, Location: url } });
  } catch (error) {
    console.error('Google Wallet link failed', error);
    return new Response('El pase no está disponible en este momento.', { status: 503, headers });
  }
}
