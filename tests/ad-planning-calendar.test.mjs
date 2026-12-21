import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calendarChoices, makeSlots } from '../app/demo-anuncios/sponsored-placement.ts';
const slots = makeSlots('2026-12-29');
const draft = { search:true, category:false, categoryId:'restaurantes', keyword:'mofongo', blocks:2 };
test('shows an inclusive pair of date blocks across the calendar year',()=>{
  const choices=calendarChoices(draft,slots);
  assert.deepEqual(choices[0],{ start:'2026-12-30',end:'2027-01-26',state:'trial' });
});
test('keeps simulated conflicts distinct from running out of dates',()=>{
  const choices=calendarChoices(draft,slots);
  assert.equal(choices[3].state,'trial-conflict');
  assert.equal(choices[7].state,'out-of-range');
});
test('does not call incomplete campaigns available or modify slots',()=>{
  const copy=structuredClone(slots);
  const choices=calendarChoices({...draft, keyword:''},slots);
  assert.equal(choices[0].state,'needs-details');
  assert.deepEqual(slots,copy);
});
