import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {getWorkerBundleDir,getWorkerAssetsDir} from '@cloudflare/build-output-utils';
import {readdirSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const dir=getWorkerBundleDir(process.cwd());
assert(readdirSync(getWorkerAssetsDir(process.cwd())).includes('logo.png'));
const mf=new Miniflare(convertV4MiniflareOptions({
  compatibilityDate:'2026-09-17',compatibilityFlags:['nodejs_compat','global_fetch_strictly_public'],
  modulesRoot:dir, modules:readdirSync(dir).sort((a,b)=>a==='index.mjs'?-1:b==='index.mjs'?1:0).map(file=>({
    type:file.endsWith('.wasm')?'CompiledWasm':file.endsWith('.bin')?'Data':'ESModule', path:join(dir,file)
  })),
  bindings:{PICHEA_STAGE:'beta',STRIPE_WEBHOOK_SECRET:'whsec_fixture'},
  outboundService:()=>new Response('offline',{status:503})
}));
const checks=['/','/buscar?q=cafe','/mapa','/market','/clasificados','/eventos','/negocios','/planes','/entrar','/publicar','/perfil','/panel','/admin','/sistema','/api/cron/alerts','/api/stripe/webhook'];
try {
 for(const path of checks){
   const res=await mf.dispatchFetch('https://pichea-beta.test'+path,path.includes('webhook') ? {method:'POST',body:'{}'}:{redirect:'manual'});
   const body=await res.arrayBuffer();
   console.log(path,res.status,body.byteLength);
   if(path.includes('cron')) assert.equal(res.status,401);
   else if(path.includes('webhook')) assert.equal(res.status,400);
   else if(['/panel','/admin','/sistema'].includes(path)) assert.equal(res.status,307);
   else assert.equal(res.status,200);
 }
} finally { await mf.dispose(); }
