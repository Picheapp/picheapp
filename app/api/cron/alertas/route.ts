import {db} from '@/lib/auth';

// Trabajo largo: no depende del límite corto del resto del sitio.
export const maxDuration = 300;
export const dynamic='force-dynamic';
export async function GET(req:Request){
 const secret=process.env.CRON_SECRET;if(!secret||req.headers.get('authorization')!=='Bearer '+secret)return Response.json({ok:false},{status:401});
 const c=db();if(!c)return Response.json({ok:false},{status:503});
 const r=await c.rpc('dispatch_smart_alerts',{p_user:null});return Response.json({ok:!r.error,notices:r.data||0},{status:r.error?500:200});
}
