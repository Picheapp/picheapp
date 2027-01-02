import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanProfile, clock, network, openSlots, slotDate, youtubeId } from '../lib/connect-profile.ts';

test('keeps only safe links with a label and gives each one its own id', () => {
  const p = cleanProfile({ bio: 'x'.repeat(500), shape: 'star', background: 'dark', links: [
    { id: 'a', label: 'Menú', href: 'https://example.com/m' }, { id: 'a', label: 'Dos', href: 'https://example.com/2', featured: true, on: false },
    { label: 'Malo', href: 'javascript:alert(1)' }, { label: '', href: 'https://example.com' }, null] });
  assert.equal(p.bio.length, 200); assert.equal(p.shape, 'round'); assert.equal(p.background, 'dark');
  assert.deepEqual(p.links.map(l => l.label), ['Menú', 'Dos']);
  assert.equal(new Set(p.links.map(l => l.id)).size, 2);
  assert.deepEqual([p.links[1].featured, p.links[1].on], [true, false]);
  for (const bad of [null, [], 'x', { links: 'x' }]) assert.deepEqual(cleanProfile(bad).links, []);
});
test('recognizes networks and YouTube videos without trusting look-alikes', () => {
  assert.equal(network('https://www.instagram.com/x'), 'Instagram');
  assert.equal(network('https://notinstagram.com/x'), null);
  assert.equal(youtubeId('https://youtu.be/abcdefghijk?t=1'), 'abcdefghijk');
  assert.equal(youtubeId('https://www.youtube.com/watch?v=abcdefghijk'), 'abcdefghijk');
  assert.equal(youtubeId('https://example.com/watch?v=abcdefghijk'), null);
});
test('offers only free future times in Puerto Rico time', () => {
  const s = { days: [1, 3], start_min: 540, end_min: 720, slot_min: 60 }; // lunes y miércoles, 9 a 12
  const now = Date.parse('2026-12-21T13:30:00Z'); // lunes 9:30 a. m. en PR
  assert.equal(slotDate('2026-12-21', 660).toISOString(), '2026-12-21T15:00:00.000Z');
  const free = openSlots(s, [{ starts_at: '2026-12-23T14:00:00+00:00', minutes: 60 }], now, 7);
  assert.deepEqual(free, { '2026-12-21': [660], '2026-12-23': [540, 660], '2026-12-28': [540, 600, 660] });
  // 11 p. m. del domingo en PR ya es lunes en UTC, pero todavía es domingo aquí.
  assert.equal(Object.keys(openSlots(s, [], Date.parse('2026-12-21T03:00:00Z'), 0)).length, 0);
  // Una cita larga vieja tapa todas las horas que toca.
  assert.deepEqual(openSlots(s, [{ starts_at: '2026-12-23T13:30:00Z', minutes: 90 }], now, 2)['2026-12-23'], [660]);
});
test('writes the clock like people read it', () => { assert.deepEqual([0, 540, 720, 810].map(clock), ['12:00 a. m.', '9:00 a. m.', '12:00 p. m.', '1:30 p. m.']); });

test('hologram is per card, opt-in, and independent of the original shine setting', () => {
  for (const hologram of [undefined, false, 'true', 1, {}, null]) {
    assert.equal(Boolean(cleanProfile({ hologram }).hologram), false);
  }
  const stored = cleanProfile(JSON.parse(JSON.stringify(cleanProfile({ hologram: true, shine: false }))));
  assert.equal(stored.hologram, true);
  assert.equal(cleanProfile({ ...stored, hologram: false }).shine, false);
});
