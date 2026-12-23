import { NextResponse } from 'next/server';
import { categories } from '@/lib/data';
import { TOWNS } from '@/lib/towns';
import { ACQ_SOURCES, ACQ_MEDIA, ACQ_CAMPAIGNS, DEMAND_KINDS, SEARCH_TOKEN, allowMetricValue, municipality } from '@/lib/demand-metrics';
import { createAdminClient } from '@/lib/supabase/server';

const response=(ok:boolean,status:number)=>NextResponse.json({ok},{status,headers:{'Cache-Control':'no-store'}});
export async function POST(req:Request) {
 // Preview and local fixtures never record events, even if they share production credentials.
 if (process.env.VERCEL_ENV !== 'production') return response(true,200);
 const site = req.headers.get('sec-fetch-site');
 if (site && site !== 'same-origin' && site !== 'none') return response(false,403);
 if (/bot|crawl|preview|headless|lighthouse/i.test(req.headers.get('user-agent') ?? '')) return response(true,200);
 if (!req.headers.get('content-type')?.startsWith('application/json') || Number(req.headers.get('content-length') ?? 0)>1000) return response(false,400);
 let raw:string;
 let body: Record<string,unknown>;
 try {
  const reader=req.body?.getReader();
  const buffer=new Uint8Array(1001);
  let size=0;
  if(!reader)return response(false,400);
  for(;;) {
   const { done,value }=await reader.read();
   if(done) break;
   if(size+value.length>1000) { await reader.cancel(); return response(false,413); }
   buffer.set(value,size); size+=value.length;
  }
  raw=new TextDecoder().decode(buffer.subarray(0,size));
  body=JSON.parse(raw);
  if(!body || typeof body!=='object' || Array.isArray(body)) return response(false,400);
 } catch { return response(false,400); }
 const kind=allowMetricValue(body.kind,DEMAND_KINDS);
 const token=body.token;
 const visitor=body.visitor;
 if(body.consent!==true || !kind || typeof token!=='string' || !SEARCH_TOKEN.test(token) ||
  typeof visitor!=='string' || !/^[a-z0-9]{12,40}$/.test(visitor)) return response(false,400);
 const campaign=kind==='acquisition_v1' ? allowMetricValue(body.campaign,ACQ_CAMPAIGNS) : null;
 const q=kind==='acquisition_v1' ? allowMetricValue(body.source,ACQ_SOURCES) : allowMetricValue(body.category,categories.map(c=>c.slug));
 const town=kind==='acquisition_v1' ? allowMetricValue(body.medium,ACQ_MEDIA) : municipality(body.town,Object.keys(TOWNS));
 if(kind==='acquisition_v1' && (!q||!town)) return response(false,400);
 const c=createAdminClient();
 if(!c) return response(false,503);
 const {error}=await c.from('pichea_events').insert({listing_id:campaign ? `${token}:${campaign}` : token,kind,q,town,visitor,user_id:null});
 return error ? response(false,503) : response(true,200);
}
