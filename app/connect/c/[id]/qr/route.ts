import { toBuffer, toString } from 'qrcode';
import { cardLinks, findCard } from '@/lib/connect-server';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export async function GET(req: Request,{params}: {params: Promise<{id:string}>}) {
  const c=await findCard(await params);
  if (!c) return new Response(null,{status:404});
  const p=new URL(req.url).searchParams, svg=p.get('format')==='svg';
  const options={margin:4,width:512,color:{dark:'#14245cff',light:'#ffffffff'}};
  const link=cardLinks(c).qr;
  const body=svg ? await toString(link,{...options,type:'svg'}) : new Uint8Array(await toBuffer(link,{...options,type:'png'}));
  const files=svg ? ['image/svg+xml','svg'] : ['image/png','png'];
  return new Response(body,{headers:{'Content-Type':files[0],'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
    ...(p.get('download')==='1' ? {'Content-Disposition':'attachment; filename="pichea-connect.'+files[1]+'"'}:{})}});
}
