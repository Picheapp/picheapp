import test from 'node:test';
import assert from 'node:assert/strict';
import { coordinatedRelease, canCompleteWeb, isAllowedEditorialAsset } from '../lib/social-ai/release.ts';
const ports=(a,patch={})=>({
 prepare:async()=>{a.push('preflight');},
 publishInstagram:async()=>{a.push('instagram');return '123';},
 persistReceipt:async id=>{a.push('receipt:'+id);},
 finalizeWeb:async()=>{a.push('web');},...patch
});
test('confirma imágenes y guarda recibo de Meta antes de hacer pública la web',async()=>{const a=[];await coordinatedRelease(ports(a));assert.deepEqual(a,['preflight','instagram','receipt:123','web']);});
test('un fallo de preflight no produce publicaciones',async()=>{const a=[];await assert.rejects(coordinatedRelease(ports(a,{prepare:async()=>{throw new Error('bad JPEG')}})),/bad JPEG/);assert.deepEqual(a,[]);});
test('si Meta es ambiguo nunca publica en web ni vuelve a enviar',async()=>{const a=[];await assert.rejects(coordinatedRelease(ports(a,{publishInstagram:async()=>{a.push('instagram');throw new Error('timeout')}})),/timeout/);assert.deepEqual(a,['preflight','instagram']);});
test('si no se puede guardar el recibo no publica la web',async()=>{const a=[];await assert.rejects(coordinatedRelease(ports(a,{persistReceipt:async()=>{throw new Error('DB timeout')}})),/DB timeout/);assert.deepEqual(a,['preflight','instagram']);});
test('recuperación de la web exige un ID firme en un trabajo coordinado',()=>{assert.equal(canCompleteWeb({state:'needs_review',last_error:'Salida conjunta: falta web',ig_post_id:'123'}),true);assert.equal(canCompleteWeb({state:'needs_review',last_error:'Salida conjunta: falta web',ig_post_id:null}),false);assert.equal(canCompleteWeb({state:'needs_review',last_error:'legacy',ig_post_id:'123'}),false);});
test('rechaza URL arbitraria, protocolo inseguro, credenciales y otros buckets',()=>{const o='https://sample.supabase.co';assert.equal(isAllowedEditorialAsset(o+'/storage/v1/object/public/pichea-editorial/sample.jpg',o),true);assert.equal(isAllowedEditorialAsset('https://pichea-noticias-media-pichea-apps-projects.vercel.app/2026-12-22/x.jpg',o),true);for(const u of ['http://sample.supabase.co/a','https://attacker.example/a','https://a:b@sample.supabase.co/storage/v1/object/public/pichea-editorial/x','https://sample.supabase.co/storage/v1/object/public/other/x'])assert.equal(isAllowedEditorialAsset(u,o),false);});
