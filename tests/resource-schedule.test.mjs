import {test} from 'node:test';
import assert from 'node:assert/strict';
import { isDate, resourceAvailable } from '../lib/resource-schedule.ts';

test('inherits business hours with no override; blocks overlap, not adjacent hours',()=>{
  const mon='2027-01-04';
  const s={week:{1:{start:'09:00',end:'17:00'}},blocks:[{date:mon,start:'12:00',end:'13:00'}]};
  assert.equal(resourceAvailable(null,mon,'09:00',60),true);
  assert.equal(resourceAvailable(s,mon,'11:00',60),true);
  assert.equal(resourceAvailable(s,mon,'11:30',60),false);
  assert.equal(resourceAvailable(s,mon,'12:00',60),false);
  assert.equal(resourceAvailable(s,mon,'13:00',60),true);
  assert.equal(resourceAvailable(s,mon,'16:30',60),false);
  assert.equal(resourceAvailable(s,'2027-01-05','11:00',60),false);
  assert.equal(resourceAvailable({week:null,blocks:[{date:mon}]},mon,'09:00',60),false);
  assert.equal(resourceAvailable({week:{1:{start:'17:00',end:'09:00'}},blocks:[]},mon,'09:00',60),false);
  assert.equal(isDate('2027-02-30'),false);
});
