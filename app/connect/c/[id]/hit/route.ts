import { db } from '@/lib/auth';
import { connectEnabled, validCardId } from '@/lib/connect-server';
export const dynamic = 'force-dynamic';
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, item = (await req.text()).slice(0, 41), none = new Response(null, { status: 204 });
  if (connectEnabled() && validCardId(id) && /^[a-z0-9]{1,12}$/.test(item)) await db()?.rpc('connect_hit', { p_card_id: id, p_item: item });
  return none;
}
