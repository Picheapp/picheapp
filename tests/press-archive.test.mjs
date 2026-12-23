import test from 'node:test';
import assert from 'node:assert/strict';
import { pressArchive } from '../lib/press-archive.ts';

test('el archivo usa enlaces externos únicos de artículos o episodios, no portadas genéricas', ()=>{
  assert.equal(new Set(pressArchive.map(x=>x.url)).size,pressArchive.length);
  for(const item of pressArchive){
    const url=new URL(item.url);
    assert.equal(url.protocol,'https:');
    assert.ok(url.pathname.length>1);
    assert.ok(item.summary.length>35);
    assert.match(item.date,/^\d{4}-\d{2}-\d{2}$/);
  }
});
test('los comunicados de la marca quedan separados de reportajes y entrevistas',()=>{
  assert.ok(pressArchive.some(x=>x.kind==='comunicado' && x.outlet==='Pichea LLC'));
  assert.ok(pressArchive.some(x=>x.kind==='articulo' && x.outlet==='Metro Puerto Rico'));
  assert.ok(pressArchive.some(x=>x.kind==='audio' && x.url.includes('92019379')));
});

test('Telemundo enlaza al video original y tiene fecha local y portada acreditada',()=>{
  const report = pressArchive.find(item => item.id === 'telemundo-pr-2329813');
  assert.equal(report?.kind, 'video');
  assert.equal(report?.date, '2022-04-24');
  assert.equal(new URL(report.url).hostname, 'www.telemundopr.com');
  assert.match(report.url, /\/2329813\/$/);
  assert.equal(report.logo, '/prensa/telemundo-pr.png');
  assert.equal(report.photoCredit, 'Telemundo Puerto Rico');
});
