import test from 'node:test';
import assert from 'node:assert/strict';
import { canonical, recent, similar, parseDraft, corroborated, MetaClient, caption, manualInstagram, isReviewedDesign, EDITORIAL_DESIGN_VERSION } from '../lib/social-ai/core.ts';
const sources=[{title:'Puerto Rico anuncia nuevas rutas de transporte público',url:'https://example.com/one',name:'Medio A',description:'Nueva ruta anunciada el día de hoy.',date:new Date().toISOString(),region:'PR'},{title:'Puerto Rico anuncia nuevas rutas para transporte público',url:'https://other.example/two',name:'Medio B',description:'El anuncio incluye rutas adicionales.',date:new Date().toISOString(),region:'PR'}];
const draft={title:'La isla amplía sus opciones de transporte colectivo',summary:'Dos medios informan sobre nuevas rutas de transporte público anunciadas en Puerto Rico.',body:'El anuncio se refiere a la ampliación de opciones de transporte público en Puerto Rico. Las fuentes consultadas informaron sobre rutas adicionales.',topic:'puerto-rico',sources:[0,1],sensitive:false};
test('canonicalización, actualidad y semejanza',()=>{assert.equal(canonical('https://example.com/a?utm_source=x#foo'),'https://example.com/a');assert.equal(canonical('http://example.com'),null);assert.equal(canonical('https://user:secret@example.com'),null);assert.equal(recent('invalid'),false);assert.equal(recent(new Date(Date.now()-3*86400000).toISOString()),false);assert.equal(recent(sources[0].date),true);assert.equal(similar(sources[0].title,sources[1].title),true)});
test('borrador respaldado por índices válidos',()=>{const d=parseDraft(draft,sources);assert.ok(d);assert.ok(corroborated(d));assert.match(caption(d,'test'),/Ilustración editorial/);assert.equal(parseDraft({...draft,topic:'inventado'},sources),null);assert.equal(parseDraft({...draft,sources:[99]},sources),null);assert.equal(parseDraft({...draft,title:sources[0].title},sources),null);assert.equal(corroborated(parseDraft({...draft,sensitive:true},sources)),false);});
const response=(value)=>Response.json(value);
test('Meta: valida cuenta, cuota, contenedor y publicación',async()=>{const requests=[];const client=new MetaClient('test','123',async(url,opt)=>{requests.push([url.pathname,opt.method,opt.body?.toString()]); assert.equal(opt.headers.Authorization,'Bearer test'); if(url.pathname.endsWith('/123'))return response({id:'123',username:'pichea.pr'});if(url.pathname.endsWith('content_publishing_limit'))return response({data:[{quota_usage:2,config:{quota_total:50}}]});if(url.pathname.endsWith('/media'))return response({id:'456'});if(url.pathname.endsWith('/456'))return response({status_code:'FINISHED'});return response({id:'789'});},async()=>{});let saved='';assert.equal(await client.publish('https://example.com/image.jpg','test',async id=>{saved=id}),'789');assert.equal(saved,'456');assert.equal(requests.filter(x=>x[0].endsWith('/media_publish')).length,1);});
test('Meta: cuenta incorrecta y cuota agotada no publican',async()=>{const bad=new MetaClient('test','123',async()=>response({id:'123',username:'wrong'}));await assert.rejects(bad.verify(),/no es/);let count=0;const quota=new MetaClient('test','123',async()=>++count===1?response({id:'123',username:'pichea.pr'}):response({data:[{quota_usage:50,config:{quota_total:50}}]}));await assert.rejects(quota.publish('https://example.com/a.jpg','test',async()=>{}),/cuota/);assert.equal(count,2);});
test('Meta: respuesta ambigua no dispara reintento del publish',async()=>{let sends=0;const client=new MetaClient('test','123',async(url)=>{if(url.pathname.endsWith('/123'))return response({id:'123',username:'pichea.pr'});if(url.pathname.endsWith('content_publishing_limit'))return response({data:[{quota_usage:0,config:{quota_total:50}}]});if(url.pathname.endsWith('/media'))return response({id:'456'});if(url.pathname.endsWith('/456'))return response({status_code:'FINISHED'});sends++;throw new Error('timeout');},async()=>{});await assert.rejects(client.publish('https://example.com/a.jpg','test',async()=>{}),/timeout/);assert.equal(sends,1);});

test('Meta Unified Login: usa el host oficial y verifica el ID de la cuenta del token',async()=>{
 const seen=[];
 const ig='17841408495409631';
 const client=new MetaClient('test',ig,async(url,options)=>{
  seen.push([url.href,options.method]);
  assert.equal(url.origin,'https://graph.facebook.com');
  assert.equal(url.pathname,'/v27.0/'+ig);
  assert.equal(url.searchParams.get('fields'),'id,username');
  assert.equal(url.searchParams.has('access_token'),false);
  assert.equal(options.headers.Authorization,'Bearer test');
  assert.equal(options.redirect,'error');
  return response({id:ig,username:'Pichea.PR'});
 });
 assert.deepEqual(await client.verify(),{id:ig,username:'pichea.pr'});
 assert.equal(seen.length,1);
});
test('Meta Unified Login: ID incorrecto con nombre correcto no hace POST',async()=>{
 const methods=[];
 const client=new MetaClient('test','123',async(url,opt)=>{
  methods.push(opt.method);
  return response({id:'456',username:'pichea.pr'});
 });
 await assert.rejects(client.publish('https://example.com/image.jpg','test',async()=>{}),/no es/);
 assert.deepEqual(methods,['GET']);
});

test('foto editorial conserva el crédito real y no se etiqueta como IA',()=>{
 const d=parseDraft(draft,sources);
 const editorial=manualInstagram('  Titular.\n\nTexto.  ',' NOAA / foto de archivo ');
 assert.equal(caption({...d,manualInstagram:editorial},'test'),'Titular.\n\nTexto.\n\nFoto: NOAA / foto de archivo');
 assert.throws(()=>manualInstagram('texto',''),/crédito/);
 assert.throws(()=>manualInstagram('texto','crédito\ninvalido'),/crédito/);
 assert.throws(()=>manualInstagram('a'.repeat(1801),'NOAA'),/crédito/);
 assert.equal(corroborated({...d,manualInstagram:editorial}),false);
});
test('recuperación de 9007 comprueba FINISHED y reusa el mismo contenedor sin crearlo de nuevo',async()=>{
  const calls=[];
  const client=new MetaClient('token','123',async(u,o)=>{
   calls.push([u.pathname,o.method,o.body?.toString()]);
   if(u.pathname.endsWith('/123'))return response({id:'123',username:'pichea.pr'});
   if(u.pathname.endsWith('/456'))return response({id:'456',status_code:'FINISHED'});
   if(u.pathname.endsWith('/media_publish'))return response({id:'789'});
   throw new Error('Ruta inesperada');
  });
  assert.equal(await client.publishExistingContainer('456'),'789');
  assert.deepEqual(calls.map(x=>x.slice(1)),[['GET',undefined],['GET',undefined],['POST','creation_id=456']]);
});
test('recuperación no envía el POST si Meta ya publicó o no confirma FINISHED',async()=>{
 for(const state of ['PUBLISHED','ERROR','EXPIRED','IN_PROGRESS','UNKNOWN']){
  let posts=0;
  const client=new MetaClient('token','123',async(u,o)=>{
   if(o.method==='POST')posts++;
   return response(u.pathname.endsWith('/123')?{id:'123',username:'pichea.pr'}:{id:'456',status_code:state});
  });
  await assert.rejects(client.publishExistingContainer('456'),new RegExp(state));
  assert.equal(posts,0);
 }
});

test('solo permite artes V2 con una revisión visual explícita',()=>{assert.equal(isReviewedDesign({}),false);assert.equal(isReviewedDesign(null),false);assert.equal(isReviewedDesign({designVersion:'pichea-noticias-v1',designReviewed:true}),false);assert.equal(isReviewedDesign({designVersion:EDITORIAL_DESIGN_VERSION,designReviewed:false}),false);assert.equal(isReviewedDesign({designVersion:EDITORIAL_DESIGN_VERSION,designReviewed:'true'}),false);assert.equal(isReviewedDesign({designVersion:EDITORIAL_DESIGN_VERSION,designReviewed:true}),true);});
