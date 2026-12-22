import { timingSafeEqual } from 'node:crypto';
import { tick } from '@/lib/social-ai/service';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=300;
function allowed(req:Request) {
 const key=process.env.CRON_SECRET;
 if(!key) return false;
 const a=Buffer.from(req.headers.get('authorization')||''),b=Buffer.from('Bearer '+key);
 return a.length===b.length && timingSafeEqual(a,b);
}
export async function GET(req:Request) {
 if(!allowed(req)) return Response.json({error:'Unauthorized'},{status:401});
 // Preview deployments must never run the production publisher.
 if(process.env.VERCEL_ENV && process.env.VERCEL_ENV!=='production') return Response.json({disabled:true});
 try {return Response.json(await tick(req));}
 catch {return Response.json({error:'La ejecución editorial no se completó; revisa la cola.'},{status:500});}
}
