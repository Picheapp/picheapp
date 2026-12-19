import { findCard } from '@/lib/connect-server';
export const dynamic = 'force-dynamic';
export async function GET(req: Request, {params}: {params: Promise<{id:string}>}) {
  const card=await findCard(await params);
  if (!card) return new Response(null,{status:404});
  const path='/connect/'+encodeURIComponent(card.business_slug)+'/'+encodeURIComponent(card.slug);
  const source=new URL(req.url).searchParams.get('from');
  const suffix=source==='qr'||source==='nfc' ? '?from='+source : '';
  return new Response(null,{status:302,headers:{Location:path+suffix,'Cache-Control':'no-store'}});
}
