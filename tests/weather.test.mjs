import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';

const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pichea-weather-tests-'));
try {
  execFileSync(process.execPath,['node_modules/typescript/bin/tsc','--skipLibCheck','--target','ES2022','--module','commonjs','--outDir',dir,'lib/weather-towns.ts','lib/weather-observations.ts']);
  const require=createRequire(import.meta.url);
  const { weatherTowns, nearbyWeatherTown, weatherTownForHome }=require(path.join(dir,'weather-towns.js'));
  const { chooseWeather }=require(path.join(dir,'weather-observations.js'));
  test('all 78 towns have unique and finite coordinates; location resolves locally',()=>{
    assert.equal(new Set(weatherTowns.map(t=>t.id)).size,78);
    assert.ok(weatherTowns.every(t=>t.point.every(Number.isFinite)));
    assert.equal(nearbyWeatherTown(18.466,-66.106),'san juan');
    assert.equal(nearbyWeatherTown(40.71,-74),null);
    assert.equal(weatherTownForHome('San Juan, PR'),'san juan');
    assert.equal(weatherTownForHome('Condado'),'san juan');
    assert.equal(weatherTownForHome('Fuera de Puerto Rico'),null);
  });
  const now=Date.parse('2026-12-18T12:00:00Z');
  const fresh={icaoId:'TJSJ',lat:18.44,lon:-66,obsTime:now/1000-600,temp:26,cover:'FEW'};
  test('uses only fresh nearby official observations and converts to Fahrenheit',()=>{
    const absent={...fresh,temp:null}; const stale={...fresh,obsTime:now/1000-10000};
    assert.equal(chooseWeather([absent,stale,{...fresh,icaoId:'OTHER'}],[18.45,-66],now),null);
    assert.deepEqual(chooseWeather([absent,stale,fresh],[18.45,-66],now),{temperature:79,condition:'Parcialmente nublado',station:'San Juan / Carolina',observedAt:'2026-12-18T11:50:00.000Z'});
    assert.equal(chooseWeather([fresh],[17.8,-67.3],now),null);
  });
} finally {
  fs.rmSync(dir,{recursive:true,force:true});
}
