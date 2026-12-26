import assert from 'node:assert/strict';
import test from 'node:test';
import * as pulse from '../lib/admin-pulse.ts';
import {readFileSync} from 'node:fs';
const date=new Date('2026-12-20T03:03:00Z');
test('counts distinct observed browsers in a trailing five-minute window, excluding future and anonymous gaps',()=>{
  assert.equal(typeof pulse.activeBrowsers,'function');
  const point=(visitor,created_at)=>({visitor,created_at});
  const values=[point('A','2026-12-20T03:00:00Z'),point('A','2026-12-20T03:01:00Z'),point('B','2026-12-20T02:58:00Z'),point('C','2026-12-20T02:57:59Z'),point('','2026-12-20T03:00:00Z'),point('future','2026-12-20T03:03:01Z')];
  assert.equal(pulse.activeBrowsers(values,date),2);
});
test('today begins at midnight in Puerto Rico, not midnight UTC',()=>{
  assert.equal(pulse.puertoRicoMidnight(date),'2026-12-19T04:00:00.000Z');
  assert.equal(pulse.puertoRicoMidnight(new Date('2026-12-20T04:00:01Z')),'2026-12-20T04:00:00.000Z');
});
test('ranks known contact actions and does not mistake sightings for taps',()=>{
  assert.deepEqual(pulse.topPulseActions([{kind:'visit'},{kind:'search'},{kind:'view'},{kind:'whatsapp'},{kind:'whatsapp'},{kind:'directions'},{kind:'call'}],['whatsapp','call','directions']),[{kind:'whatsapp',count:2},{kind:'call',count:1},{kind:'directions',count:1}]);
  assert.deepEqual(pulse.topPulseActions([],['call']),[]);
});
test('only enabled platform administrators can read the pulse',()=>{
 assert.equal(pulse.canReadPulse({role:'admin',banned:false},false),true);
 assert.equal(pulse.canReadPulse({role:'sysadmin',banned:false},false),true);
 assert.equal(pulse.canReadPulse({role:'business',banned:false},false),false);
 assert.equal(pulse.canReadPulse({role:'sysadmin',banned:true},true),false);
 assert.equal(pulse.canReadPulse(null,false),false);
});
